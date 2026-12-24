import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import {
  referenceDatabase,
  postgresSchema,
  seedReference,
} from "../scripts/postgres-schema.mjs";
import {
  setTestDatabaseFactory,
  read,
  transaction,
  id,
  type DatabaseConnection,
} from "../src/lib/sqlite";
import { postgresSql } from "../src/lib/postgres-sql";
import { registerAccount, authenticate } from "../src/lib/accounts";
import {
  getActor,
  organizationPermissions,
  type Actor,
} from "../src/lib/authorization";
import { requestOrganization, administer } from "../src/lib/management";
import { saveEvent } from "../src/lib/events";
import {
  registerForEvent,
  cancelRegistration,
  ownedTicket,
  checkIn,
} from "../src/lib/registrations";
import {
  discoverEvents,
  lookupData,
  profileData,
  notificationsData,
  analytics,
  adminData,
  userOrganizations,
  eventParticipants,
  teamData,
} from "../src/lib/queries";
import {
  saveUpload,
  loadUpload,
  removeUpload,
} from "../src/lib/upload-storage";
import { GET as health } from "../src/app/api/health/route";
import {
  growthMutation,
  passport,
  publicPortfolio,
  groveData,
} from "../src/lib/growth";
import { recommendations } from "../src/lib/recommendations";

const pg = new PGlite();
const previous = process.env.DATABASE_URL;
let source: Awaited<ReturnType<typeof referenceDatabase>>;
let student: Actor,
  owner: Actor,
  second: Actor,
  collegeId: string,
  orgId: string,
  eventId: string;
let tableNames: string[];
const password = randomBytes(24).toString("base64url");
let queue = Promise.resolve();
before(async () => {
  process.env.DATABASE_URL = "postgresql://unused.invalid/isolated-test";
  process.env.AUTH_URL = "https://convene.test";
  process.env.SMTP_HOST = "";
  source = await referenceDatabase();
  const { sql, tables } = postgresSchema(source);
  tableNames = tables;
  const [ddl, guards] = sql.split(
    "CREATE FUNCTION convene_registration_capacity()",
  );
  await pg.exec(ddl);
  await seedReference(
    source,
    { query: (sql: string, args: unknown[]) => pg.query(sql, args) },
    tables,
  );
  await pg.exec("CREATE FUNCTION convene_registration_capacity()" + guards);
  setTestDatabaseFactory(async () => {
    let release!: () => void;
    const previous = queue;
    queue = new Promise<void>((done) => {
      release = done;
    });
    await previous;
    return {
      dialect: "postgres",
      prepare(sql) {
        const query = (...args: any[]) =>
          pg.query<Record<string, any>>(postgresSql(sql), args);
        return {
          get: async (...args) => (await query(...args)).rows[0],
          all: async (...args) => (await query(...args)).rows,
          run: async (...args) => ({
            changes: (await query(...args)).affectedRows || 0,
          }),
        };
      },
      exec: async (sql) => {
        await pg.exec(sql);
      },
      close: async () => release(),
    } as DatabaseConnection;
  });
});

test("PostgreSQL import preserves every supplied row and enables RLS", async () => {
  for (const table of tableNames) {
    const expected = source.prepare(`SELECT * FROM "${table}"`).all();
    const { rows } = await pg.query(`SELECT * FROM "${table}"`);
    assert.equal(rows.length, expected.length, table);
    const normalized = new Set(
      rows.map((row) =>
        JSON.stringify(
          Object.fromEntries(Object.entries(row as object).sort()),
        ),
      ),
    );
    for (const row of expected)
      assert(
        normalized.has(
          JSON.stringify(Object.fromEntries(Object.entries(row).sort())),
        ),
        `Changed source row in ${table}`,
      );
  }
  const rls = await pg.query<{ relrowsecurity: boolean }>(
    "SELECT relrowsecurity FROM pg_class WHERE relname='auth_users'",
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  await pg.exec(
    "CREATE ROLE convene_browser NOLOGIN; GRANT USAGE ON SCHEMA public TO convene_browser; GRANT SELECT ON ALL TABLES IN SCHEMA public TO convene_browser; SET ROLE convene_browser",
  );
  try {
    assert.equal(
      (await pg.query<{ n: number }>("SELECT COUNT(*)::int n FROM users"))
        .rows[0].n,
      0,
    );
    assert.equal(
      (
        await pg.query<{ n: number }>(
          "SELECT COUNT(*)::int n FROM event_registration_stats",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await pg.exec("RESET ROLE");
  }
  assert.equal((await health()).status, 200);
});

test("PostgreSQL signup, login, case-insensitive lookup and role isolation", async () => {
  const lookups = await lookupData();
  collegeId = lookups.colleges[0].id;
  for (const name of ["pgstudent", "pgowner", "pgsecond"]) {
    const created = await registerAccount({
      name,
      email: `${name}@postgres.invalid`,
      password,
      collegeId,
    });
    const actor = await read((db) => getActor(db, created.authId));
    if (name === "pgstudent") student = actor;
    else if (name === "pgowner") owner = actor;
    else second = actor;
  }
  assert(
    (await authenticate({ email: student.email.toUpperCase(), password }))
      ?.id === student.authId,
  );
  assert.equal(
    await authenticate({ email: student.email, password: "incorrect" }),
    null,
  );
  assert.deepEqual(student.roles, ["student"]);
  const demo = await read((db) =>
    db.prepare("SELECT email FROM users WHERE is_demo=1 LIMIT 1").get(),
  );
  await assert.rejects(() =>
    registerAccount({
      name: "No demo claiming",
      email: demo!.email,
      password,
      collegeId,
    }),
  );
  assert.equal((await profileData(student)).colleges?.id, collegeId);
});

test("PostgreSQL organization approval, publication, filters and permissions", async () => {
  orgId = await requestOrganization(owner, {
    name: "PostgreSQL QA Society",
    category: "Technology",
    description: "A dedicated PostgreSQL workflow validation society.",
  });
  await transaction((db) =>
    db
      .prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'admin')")
      .run(owner.profileId),
  );
  owner = await read((db) => getActor(db, owner.authId));
  await administer(owner, {
    operation: "organization",
    organizationId: orgId,
    approved: true,
  });
  const start = Date.now() + 3600000;
  const venue = await read((db) =>
    db
      .prepare("SELECT id FROM venues WHERE college_id=? LIMIT 1")
      .get(collegeId),
  );
  eventId = await saveEvent(owner, {
    organizationId: orgId,
    title: "Postgres Registration Workshop",
    description:
      "An isolated event that checks persistent PostgreSQL registration and ticket workflows.",
    category: "Workshop",
    venueId: String(venue!.id),
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(start + 3600000).toISOString(),
    registrationOpensAt: new Date(Date.now() - 3600000).toISOString(),
    registrationClosesAt: new Date(start - 1000).toISOString(),
    capacity: 1,
    visibility: "public",
    requirements: "",
    department: "",
    minYear: "",
    status: "published",
  });
  const discovery = await discoverEvents({
    q: "postgres registration",
    sort: "popular",
    date: new Date().toISOString().slice(0, 10),
  });
  assert(discovery.events.some((e) => e.id === eventId));
  assert.equal(
    discovery.events.find((e) => e.id === eventId)!.confirmed_count,
    0,
  );
  assert.equal(
    (await userOrganizations(owner))
      .find((o) => o.id === orgId)!
      .permissions.includes("events"),
    true,
  );
  assert.deepEqual(
    await read((db) => organizationPermissions(db, student, orgId)),
    [],
  );
  await assert.rejects(() => eventParticipants(student, eventId));
  assert((await teamData(owner, orgId)).members.length > 0);
});

test("PostgreSQL registration capacity, ticket privacy, cancellation and attendance", async () => {
  const registration = await registerForEvent(student, eventId);
  await assert.rejects(() => registerForEvent(second, eventId), /full/i);
  await assert.rejects(() => ownedTicket(second, registration.ticketId));
  const ticket = await ownedTicket(student, registration.ticketId);
  assert(ticket.credential);
  await cancelRegistration(student, registration.registrationId);
  assert((await ownedTicket(student, registration.ticketId)).revoked_at);
  const fresh = await registerForEvent(student, eventId);
  const rotated = await ownedTicket(student, fresh.ticketId);
  assert.notEqual(rotated.credential, ticket.credential);
  await checkIn(owner, eventId, String(rotated.credential));
  await assert.rejects(
    () => checkIn(owner, eventId, String(rotated.credential)),
    /already/,
  );
  assert.equal((await eventParticipants(owner, eventId)).total, 1);
  assert((await notificationsData(student)).length > 0);
  assert.equal((await analytics(owner, orgId)).registered, 1);
  assert.equal((await analytics(owner, orgId)).trends[0].registrations, 1);
  assert.equal((await adminData(owner)).counts.accounts, 3);
  await assert.rejects(
    () =>
      pg.query(
        "INSERT INTO registrations(id,event_id,user_id,status,registered_at) VALUES($1,$2,$3,'confirmed',$4)",
        [id(), eventId, second.profileId, new Date().toISOString()],
      ),
    /EVENT_FULL/,
  );
});

test("Supabase upload operations keep objects private and surface failures", async () => {
  const originalFetch = globalThis.fetch;
  const oldUrl = process.env.SUPABASE_URL,
    oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://storage-test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-test-key";
  const bytes = Buffer.from("isolated fake image"),
    filename = `${id()}.webp`;
  const calls: { url: string; method: string; authorization: string | null }[] =
    [];
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    calls.push({
      url: request.url,
      method: request.method,
      authorization: request.headers.get("authorization"),
    });
    if (request.method === "GET")
      return new Response(bytes, { headers: { "Content-Type": "image/webp" } });
    return Response.json({ Key: filename });
  };
  try {
    await saveUpload(filename, bytes);
    assert.deepEqual(await loadUpload(filename), bytes);
    await removeUpload(filename);
    assert.equal(calls.length, 3);
    assert(
      calls.every(
        (c) =>
          !c.url.includes("/public/") &&
          c.authorization === "Bearer server-test-key",
      ),
    );
    await assert.rejects(() => loadUpload("../../private.env"));
    globalThis.fetch = async () =>
      Response.json({ message: "unavailable" }, { status: 503 });
    await assert.rejects(
      () => saveUpload(`${id()}.webp`, bytes),
      /unavailable/,
    );
  } finally {
    globalThis.fetch = originalFetch;
    process.env.SUPABASE_URL = oldUrl;
    process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});

test("PostgreSQL journey features preserve privacy, derived growth and recommendations", async () => {
  const x = await growthMutation(student, "experience", {
    title: "An independent campus prototype",
    category_id: "technology",
    format: "Project",
    role: "contributor",
    occurred_at: new Date(Date.now() - 86400000).toISOString(),
  });
  await assert.rejects(() => growthMutation(student, "verify", { id: x.id }));
  await growthMutation(owner, "verify", { id: x.id });
  await growthMutation(student, "preferences", {
    interests: "technology",
    roles: "contributor",
    max_cost: 0,
    max_minutes: 240,
    available_days: "0,1,2,3,4,5,6",
    portfolio_public: true,
  });
  assert.equal(
    (await publicPortfolio(student.profileId)).experiences.length,
    0,
  );
  await growthMutation(student, "experience-sharing", {
    id: x.id,
    shared: true,
  });
  assert.equal(
    (await publicPortfolio(student.profileId)).experiences.length,
    1,
  );
  assert((await passport(student)).experiences.some((e) => e.id === x.id));
  assert((await groveData(student)).counts.technology >= 1);
  assert((await recommendations(student)).cards.every((c) => c.reasons.length));
});

after(async () => {
  setTestDatabaseFactory(undefined);
  process.env.DATABASE_URL = previous;
  source?.close();
  await pg.close();
});
