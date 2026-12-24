import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { GET as healthCheck } from "../src/app/api/health/route";
import { fork } from "node:child_process";
import { migrate } from "../scripts/migrate.mjs";
import { syncAttendance } from "../src/lib/growth";
import { transaction, read, id, now, digest } from "../src/lib/sqlite";
import {
  provision,
  authenticate,
  hashPassword,
  registerAccount,
  consumeAccountToken,
} from "../src/lib/accounts";
import {
  getActor,
  requireAdmin,
  requireOrganization,
  type Actor,
} from "../src/lib/authorization";
import { saveEvent, transitionEvent } from "../src/lib/events";
import {
  registerForEvent,
  cancelRegistration,
  ownedTicket,
  checkIn,
} from "../src/lib/registrations";
import {
  manageTeam,
  administer,
  updatePreferences,
  updateProfile,
  requestOrganization,
  recordEventView,
} from "../src/lib/management";
import { csvCell, assertSameOrigin } from "../src/lib/http";
const temp = mkdtempSync(resolve(tmpdir(), "convene-tests-"));
process.env.DATABASE_URL = `file:${resolve(temp, "convene.db")}`;
process.env.AUTH_URL = "http://localhost:3000";
process.env.SMTP_HOST = "";
process.env.REQUIRE_EMAIL_VERIFICATION = "false";
const password = randomBytes(22).toString("base64url");
let student: Actor,
  other: Actor,
  owner: Actor,
  admin: Actor,
  editor: Actor,
  viewer: Actor;
let orgId: string, collegeId: string, venueId: string, hash: string;
const reports: string[] = [];
before(async () => {
  copyFileSync(
    "../references/convene_sqlite_kit/convene.db",
    resolve(temp, "convene.db"),
  );
  await migrate(resolve(temp, "convene.db"));
  hash = await hashPassword(password);
  const actors = await transaction(async (db) => {
    collegeId = String(
      (await db.prepare("SELECT id FROM colleges LIMIT 1").get())!.id,
    );
    venueId = String(
      (await db
        .prepare("SELECT id FROM venues WHERE college_id=? LIMIT 1")
        .get(collegeId))!.id,
    );
    return await Promise.all(
      ["student", "other", "owner", "admin", "editor", "viewer"].map(
        async (name) => {
          const a = await provision(
            db,
            `${name}@test.invalid`,
            name,
            hash,
            collegeId,
          );
          return await getActor(db, a.authId);
        },
      ),
    );
  });
  [student, other, owner, admin, editor, viewer] = actors;
  orgId = await requestOrganization(owner, {
    name: "Integration Test Society",
    category: "Technology",
    description: "An isolated organization used only in integration tests.",
  });
  await transaction(async (db) => {
    await db
      .prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'admin')")
      .run(admin.profileId);
  });
  admin = await read(async (db) => await getActor(db, admin.authId));
  await administer(admin, {
    operation: "organization",
    organizationId: orgId,
    approved: true,
  });
  await manageTeam(owner, {
    organizationId: orgId,
    email: editor.email,
    role: "editor",
  });
  await manageTeam(owner, {
    organizationId: orgId,
    email: viewer.email,
    role: "viewer",
  });
});
function eventInput(changes: Record<string, unknown> = {}) {
  const start = Date.now() + 3600000;
  return {
    organizationId: orgId,
    title: `Integration event ${id().slice(0, 7)}`,
    description:
      "An isolated campus experience for meaningful integration testing.",
    category: "Workshop",
    venueId,
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(start + 3600000).toISOString(),
    registrationOpensAt: new Date(Date.now() - 3600000).toISOString(),
    registrationClosesAt: new Date(start - 1000).toISOString(),
    capacity: 5,
    visibility: "public",
    requirements: "",
    department: "",
    minYear: "",
    status: "published",
    ...changes,
  };
}
async function newEvent(changes: Record<string, unknown> = {}) {
  return saveEvent(owner, eventInput(changes));
}
async function races(
  messages: {
    actor: Actor;
    eventId: string;
    credential?: string;
  }[],
) {
  const workers = messages.map(() =>
    fork(resolve("tests/race-worker.ts"), [], {
      execArgv: ["--import", "tsx"],
      env: { ...process.env },
      stdio: ["ignore", "ignore", "pipe", "ipc"],
    }),
  );
  try {
    await Promise.all(
      workers.map(
        (w) =>
          new Promise<void>((done, reject) => {
            w.once("message", () => done());
            w.once("error", reject);
            w.once("exit", (code) => {
              if (code) reject(new Error(`Worker exited ${code}`));
            });
          }),
      ),
    );
    return await Promise.all(
      workers.map(
        (w, i) =>
          new Promise<{
            ok: boolean;
            message?: string;
            result?: unknown;
          }>((done, reject) => {
            w.once("message", (m) =>
              done(
                m as {
                  ok: boolean;
                },
              ),
            );
            w.once("error", reject);
            w.send(messages[i]);
          }),
      ),
    );
  } finally {
    for (const w of workers) w.kill();
  }
}
test("all supplied rows survive additive migrations unchanged", async () => {
  const source = new DatabaseSync(
    "../references/convene_sqlite_kit/convene.db",
    { readOnly: true },
  );
  try {
    for (const t of source
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
      )
      .all()) {
      const table = String(t.name),
        rows = source.prepare(`SELECT * FROM ${table}`).all();
      const columns = Object.keys(rows[0] || {});
      const actual = await read((db) =>
        db.prepare(`SELECT ${columns.join(",")} FROM ${table}`).all(),
      );
      for (const row of rows)
        assert(
          actual.some((r) => JSON.stringify(r) === JSON.stringify(row)),
          `Missing or changed source row in ${table}`,
        );
    }
  } finally {
    source.close();
  }
});
test("migrations are repeatable without changes", async () => {
  await migrate(resolve(temp, "convene.db"));
  assert.equal(
    await read(async (db) =>
      Number(
        (await db.prepare("SELECT COUNT(*) n FROM _prisma_migrations").get())!
          .n,
      ),
    ),
    4,
  );
});
test("integrity and foreign keys remain valid", async () => {
  assert.deepEqual(
    await read(
      async (db) => await db.prepare("PRAGMA foreign_key_check").all(),
    ),
    [],
  );
  assert.equal(
    await read(
      async (db) =>
        (await db.prepare("PRAGMA integrity_check").get())!.integrity_check,
    ),
    "ok",
  );
});
test("passwords use Argon2id and login validates credentials", async () => {
  assert.match(hash, /^\$argon2id\$/);
  assert(
    (await authenticate({ email: student.email, password }))?.id ===
      student.authId,
  );
  assert.equal(
    await authenticate({ email: student.email, password: "not-the-password" }),
    null,
  );
  assert.equal(
    await authenticate({ email: "missing@test.invalid", password }),
    null,
  );
});
test("demo profiles have no credentials and cannot be linked by email or identity", async () => {
  const demo = await read(
    async (db) =>
      (await db
        .prepare("SELECT id,email FROM users WHERE is_demo=1 LIMIT 1")
        .get())!,
  );
  assert.equal(await authenticate({ email: demo.email, password }), null);
  await assert.rejects(() =>
    registerAccount({
      name: "Attempted link",
      email: demo.email,
      password,
      collegeId,
    }),
  );
  await assert.rejects(
    async () =>
      await transaction(async (db) => {
        await db
          .prepare(
            "INSERT INTO auth_users(id,profile_id,email,password_hash) VALUES(?,?,?,?)",
          )
          .run(id(), String(demo.id), "another@test.invalid", hash);
      }),
  );
});
test("registration cannot grant platform privileges or organization memberships", async () => {
  const a = await registerAccount({
    name: "New Student",
    email: "new@test.invalid",
    password,
    collegeId,
    role: "admin",
  });
  assert.deepEqual(
    (await read(async (db) => await getActor(db, a.authId))).roles,
    ["student"],
  );
  assert.equal(
    await read(async (db) =>
      Number(
        (await db
          .prepare(
            "SELECT COUNT(*) n FROM organization_members WHERE user_id=?",
          )
          .get(a.profileId))!.n,
      ),
    ),
    0,
  );
});
test("students cannot create events, manage teams, administer or export participants", async () => {
  await assert.rejects(() => saveEvent(student, eventInput()));
  await assert.rejects(() =>
    manageTeam(student, {
      organizationId: orgId,
      email: other.email,
      role: "manager",
    }),
  );
  await assert.rejects(() =>
    administer(student, {
      operation: "organization",
      organizationId: orgId,
      approved: true,
    }),
  );
  await assert.rejects(
    async () => await read(async (db) => await requireAdmin(db, student)),
  );
  const { eventParticipants } = await import("../src/lib/queries");
  await assert.rejects(() =>
    Promise.resolve().then(
      async () =>
        await eventParticipants(
          student,
          "12345678-1234-4234-8234-123456789012",
        ),
    ),
  );
});
test("organizer cannot modify another organization’s events", async () => {
  const foreign = await read(async (db) =>
    String(
      (await db
        .prepare("SELECT id FROM events WHERE organization_id<>? LIMIT 1")
        .get(orgId))!.id,
    ),
  );
  await assert.rejects(() => transitionEvent(owner, foreign, "cancelled"));
  await assert.rejects(async () =>
    saveEvent(
      editor,
      {
        ...eventInput(),
        organizationId: await read(async (db) =>
          String(
            (await db
              .prepare("SELECT organization_id FROM events WHERE id=?")
              .get(foreign))!.organization_id,
          ),
        ),
      },
      foreign,
    ),
  );
});
test("team role changes cannot escalate self or edit owners", async () => {
  const self = await read(async (db) =>
    String(
      (await db
        .prepare(
          "SELECT id FROM organization_members WHERE user_id=? AND organization_id=?",
        )
        .get(owner.profileId, orgId))!.id,
    ),
  );
  await assert.rejects(() =>
    manageTeam(owner, {
      organizationId: orgId,
      memberId: self,
      role: "manager",
    }),
  );
  await assert.rejects(() =>
    manageTeam(editor, {
      organizationId: orgId,
      email: other.email,
      role: "manager",
    }),
  );
  await assert.rejects(
    async () =>
      await read(
        async (db) =>
          await requireOrganization(db, viewer, orgId, "registrations"),
      ),
  );
  await assert.doesNotReject(
    async () =>
      await read(
        async (db) => await requireOrganization(db, viewer, orgId, "analytics"),
      ),
  );
});
test("event creation, editing, publication and input validation", async () => {
  const draft = await newEvent({ status: "draft" });
  await saveEvent(
    owner,
    eventInput({ title: "Revised campus workshop", status: "draft" }),
    draft,
  );
  await transitionEvent(owner, draft, "published");
  assert.equal(
    await read(
      async (db) =>
        (await db.prepare("SELECT status FROM events WHERE id=?").get(draft))!
          .status,
    ),
    "published",
  );
  await assert.rejects(() =>
    newEvent({ endsAt: new Date(Date.now() - 60000).toISOString() }),
  );
  await assert.rejects(() => newEvent({ capacity: 0 }));
  await assert.rejects(() =>
    newEvent({
      registrationClosesAt: new Date(Date.now() + 999999999).toISOString(),
    }),
  );
});
test("draft, moderated, unapproved, and college-restricted events reject ineligible registration", async () => {
  const draft = await newEvent({ status: "draft" });
  await assert.rejects(() => registerForEvent(student, draft));
  const blocked = await newEvent();
  await administer(admin, {
    operation: "moderation",
    eventId: blocked,
    blocked: true,
  });
  await assert.rejects(() => registerForEvent(student, blocked));
  await assert.rejects(() => saveEvent(owner, eventInput(), blocked));
  const privateEvent = await newEvent({ visibility: "college" });
  await transaction(async (db) => {
    const foreignCollege = String(
      (await db
        .prepare("SELECT id FROM colleges WHERE id<>? LIMIT 1")
        .get(collegeId))!.id,
    );
    await db
      .prepare("UPDATE users SET college_id=? WHERE id=?")
      .run(foreignCollege, other.profileId);
  });
  await assert.rejects(() => registerForEvent(other, privateEvent));
  await transaction(async (db) => {
    await db
      .prepare("UPDATE users SET college_id=? WHERE id=?")
      .run(collegeId, other.profileId);
  });
  const pendingOrg = await requestOrganization(other, {
    name: "Pending Test Team",
    category: "Community",
    description: "An organization awaiting approval for tests.",
  });
  await assert.rejects(() =>
    saveEvent(other, eventInput({ organizationId: pendingOrg })),
  );
});
test("registration creates a ticket and rejects duplicate and expired attempts", async () => {
  const event = await newEvent(),
    r = await registerForEvent(student, event),
    ticket = await ownedTicket(student, r.ticketId);
  assert.equal(ticket.registration_status, "confirmed");
  assert(String(ticket.credential).length >= 43);
  assert.notEqual(
    ticket.credential,
    await read(
      async (db) =>
        (await db
          .prepare("SELECT public_code FROM tickets WHERE id=?")
          .get(r.ticketId))!.public_code,
    ),
  );
  await assert.rejects(() => registerForEvent(student, event));
  const closed = await newEvent({
    registrationClosesAt: new Date(Date.now() - 1000).toISOString(),
  });
  await assert.rejects(() => registerForEvent(other, closed));
  const upcoming = await newEvent({
    registrationOpensAt: new Date(Date.now() + 1000).toISOString(),
  });
  await assert.rejects(() => registerForEvent(other, upcoming));
});
test("eligibility is enforced server-side", async () => {
  const e = await newEvent({ department: "Restricted Department", minYear: 5 });
  await assert.rejects(() => registerForEvent(student, e));
  await updateProfile(student, {
    name: "Student",
    department: "Restricted Department",
    studyYear: 5,
    avatarUrl: "",
  });
  assert((await registerForEvent(student, e)).ticketId);
});
test("private tickets and history are isolated by authenticated identity", async () => {
  const e = await newEvent(),
    r = await registerForEvent(student, e);
  await assert.rejects(async () => await ownedTicket(other, r.ticketId));
  await assert.rejects(() => cancelRegistration(other, r.registrationId));
  const { personalRegistrations } = await import("../src/lib/queries");
  assert(
    (await personalRegistrations(student)).some(
      (x) => x.ticket_id === r.ticketId,
    ),
  );
  assert(
    !(await personalRegistrations(other)).some(
      (x) => x.ticket_id === r.ticketId,
    ),
  );
});
test("cancellation revokes the credential and re-registration safely rotates it", async () => {
  const e = await newEvent(),
    r = await registerForEvent(student, e),
    old = (await ownedTicket(student, r.ticketId)).credential;
  await cancelRegistration(student, r.registrationId);
  assert((await ownedTicket(student, r.ticketId)).revoked_at);
  const again = await registerForEvent(student, e);
  assert.equal(again.ticketId, r.ticketId);
  assert.notEqual((await ownedTicket(student, r.ticketId)).credential, old);
  await assert.rejects(() => checkIn(owner, e, `convene:${old}`));
});
test("last-seat race across four independent Node processes cannot oversubscribe", async () => {
  const participants = await transaction(
    async (db) =>
      await Promise.all(
        ["race1", "race2", "race3", "race4"].map(async (n) => {
          const a = await provision(
            db,
            `${n}@test.invalid`,
            n,
            hash,
            collegeId,
          );
          return await getActor(db, a.authId);
        }),
      ),
  );
  const e = await newEvent({ capacity: 1 }),
    results = await races(participants.map((actor) => ({ actor, eventId: e })));
  assert.equal(results.filter((r) => r.ok).length, 1, JSON.stringify(results));
  assert.equal(
    await read(async (db) =>
      Number(
        (await db
          .prepare(
            "SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='confirmed'",
          )
          .get(e))!.n,
      ),
    ),
    1,
  );
  const winner = await read(
    async (db) =>
      (await db
        .prepare("SELECT user_id FROM registrations WHERE event_id=?")
        .get(e))!,
  );
  await assert.rejects(
    async () =>
      await transaction(
        async (db) =>
          await db
            .prepare(
              "INSERT INTO registrations(id,event_id,user_id,status,registered_at) VALUES(?,?,?,'confirmed',?)",
            )
            .run(
              id(),
              e,
              participants.find((a) => a.profileId !== winner.user_id)!
                .profileId,
              now(),
            ),
      ),
  );
});
test("ticket verification rejects invalid, duplicate, wrong-event and unauthorized check-ins", async () => {
  const e = await newEvent(),
    r = await registerForEvent(student, e),
    token = String((await ownedTicket(student, r.ticketId)).credential);
  await assert.rejects(() => checkIn(student, e, `convene:${token}`));
  await assert.rejects(() => checkIn(owner, e, "x".repeat(43)));
  const otherEvent = await newEvent();
  await assert.rejects(() => checkIn(owner, otherEvent, `convene:${token}`));
  const checked = await checkIn(owner, e, `convene:${token}`);
  assert.equal(checked.name, "Student");
  await assert.rejects(() => checkIn(owner, e, `convene:${token}`));
});
test("concurrent duplicate check-ins create exactly one attendance row", async () => {
  const e = await newEvent(),
    r = await registerForEvent(student, e),
    credential = `convene:${(await ownedTicket(student, r.ticketId)).credential}`;
  const result = await races(
    [1, 2].map(() => ({ actor: owner, eventId: e, credential })),
  );
  assert.equal(result.filter((r) => r.ok).length, 1);
  await syncAttendance(student);
  await syncAttendance(student);
  const experiences = await read(db=>db.prepare("SELECT * FROM growth_experiences WHERE event_id=? AND user_id=?").all(e,student.profileId));
  assert.equal(experiences.length,1);
  assert.equal(experiences[0].verification,"attendance");
  assert.equal(
    await read(async (db) =>
      Number(
        (await db
          .prepare("SELECT COUNT(*) n FROM attendance WHERE ticket_id=?")
          .get(r.ticketId))!.n,
      ),
    ),
    1,
  );
});
test("event cancellation revokes all tickets, cancels registrations and notifies students", async () => {
  const e = await newEvent(),
    r = await registerForEvent(student, e);
  await transitionEvent(owner, e, "cancelled");
  const t = await ownedTicket(student, r.ticketId);
  assert(t.revoked_at);
  assert.equal(t.registration_status, "cancelled");
  await assert.rejects(() => registerForEvent(other, e));
  assert(
    await read(
      async (db) =>
        await db
          .prepare(
            "SELECT id FROM notifications WHERE user_id=? AND kind='event_cancelled'",
          )
          .get(student.profileId),
    ),
  );
});
test("password reset tokens are single-use, hashed, expiring and invalidate sessions", async () => {
  const token = randomBytes(32).toString("base64url");
  await transaction(
    async (db) =>
      await db
        .prepare(
          "INSERT INTO auth_tokens(token_hash,auth_user_id,kind,expires_at) VALUES(?,?,'reset',?)",
        )
        .run(digest(token), other.authId, Date.now() + 60000),
  );
  await consumeAccountToken(token, "reset", password);
  await assert.rejects(
    async () => await read(async (db) => await getActor(db, other.authId, 0)),
  );
  await assert.rejects(() => consumeAccountToken(token, "reset", password));
  other = await read(async (db) => await getActor(db, other.authId));
  const expired = randomBytes(32).toString("base64url");
  await transaction(
    async (db) =>
      await db
        .prepare(
          "INSERT INTO auth_tokens(token_hash,auth_user_id,kind,expires_at) VALUES(?,?,'verify',?)",
        )
        .run(digest(expired), other.authId, Date.now() - 1),
  );
  await assert.rejects(() => consumeAccountToken(expired, "verify"));
});
test("suspended accounts cannot log in or act using a previously valid session", async () => {
  const event = await newEvent();
  await administer(admin, {
    operation: "account",
    userId: other.authId,
    status: "suspended",
  });
  assert.equal(await authenticate({ email: other.email, password }), null);
  await assert.rejects(() => registerForEvent(other, event));
  await administer(admin, {
    operation: "account",
    userId: other.authId,
    status: "active",
  });
  other = await read(async (db) => await getActor(db, other.authId));
});
test("notification preferences, profile changes and discovery history persist", async () => {
  await updatePreferences(student, { inApp: false, emailEnabled: false });
  assert.equal(
    await read(
      async (db) =>
        (await db
          .prepare(
            "SELECT in_app FROM notification_preferences WHERE user_id=?",
          )
          .get(student.profileId))!.in_app,
    ),
    0,
  );
  await assert.rejects(() =>
    updatePreferences(student, { inApp: true, emailEnabled: true }),
  );
  const e = await newEvent();
  await recordEventView(student, e);
  assert(
    await read(
      async (db) =>
        await db
          .prepare(
            "SELECT event_id FROM event_views WHERE user_id=? AND event_id=?",
          )
          .get(student.profileId, e),
    ),
  );
});
test("analytics totals are calculated from actual rows and viewer data excludes participant PII", async () => {
  const { analytics } = await import("../src/lib/queries");
  const a = await analytics(owner, orgId);
  assert.equal(
    a.registered,
    await read(async (db) =>
      Number(
        (await db
          .prepare(
            "SELECT COUNT(*) n FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed'",
          )
          .get(orgId))!.n,
      ),
    ),
  );
  assert(a.attendanceRate >= 0 && a.attendanceRate <= 100);
  const campusDay = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  assert(
    a.trends.every((d) => d.date === campusDay),
    "Registration chart dates must use the campus timezone.",
  );
  assert.equal((await analytics(viewer, orgId)).recent.length, 0);
});
test("CSV formula injection and cross-site mutation attempts are blocked", () => {
  assert.equal(csvCell("=CMD()"), '"\'=CMD()"');
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.throws(() =>
    assertSameOrigin(
      new Request("http://localhost:3000/api/actions/profile", {
        headers: { origin: "https://attacker.invalid" },
      }),
    ),
  );
  assert.doesNotThrow(() =>
    assertSameOrigin(
      new Request("http://localhost:3000/api/actions/profile", {
        headers: { origin: "http://localhost:3000" },
      }),
    ),
  );
});
test("privileged changes are audited and final foreign-key integrity is clean", async () => {
  const logs = await read(
    async (db) =>
      await db
        .prepare("SELECT action FROM audit_logs WHERE action LIKE 'admin.%'")
        .all(),
  );
  assert(logs.length > 0);
  assert.deepEqual(
    await read(
      async (db) => await db.prepare("PRAGMA foreign_key_check").all(),
    ),
    [],
  );
});
test("health checks verify the database and hide connection failures", async () => {
  const healthy = await healthCheck();
  assert.equal(healthy.status, 200);
  assert.equal(healthy.headers.get("cache-control"), "no-store");
  assert.deepEqual(await healthy.json(), { status: "ok" });
  const configured = process.env.DATABASE_URL;
  try {
    process.env.DATABASE_URL = `file:${resolve(temp, "missing", "unavailable.db")}`;
    const unavailable = await healthCheck();
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { status: "unavailable" });
  } finally {
    process.env.DATABASE_URL = configured;
  }
});
after(async () => {
  const { prisma } = await import("../src/lib/prisma");
  await prisma.$disconnect();
  console.log(`Integration database: ${temp}`);
});
