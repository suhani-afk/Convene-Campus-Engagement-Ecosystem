import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { migrate } from "../scripts/migrate.mjs";
import { seedGrowth } from "../scripts/seed-growth";
import { transaction, read, id } from "../src/lib/sqlite";
import { provision } from "../src/lib/accounts";
import { getActor, type Actor } from "../src/lib/authorization";
import {
  growthMutation as mutate,
  passport,
  publicPortfolio,
  growthDetail,
  experiencePoints,
  leaderboards,
} from "../src/lib/growth";
import {
  recommendations,
  calendarData,
  calendarIcs,
} from "../src/lib/recommendations";
import { assertUploadQuota } from "../src/lib/upload-quota";
const directory = mkdtempSync(resolve(tmpdir(), "convene-growth-tests-"));
process.env.DATABASE_URL = `file:${resolve(directory, "convene.db")}`;
delete process.env.NETLIFY_DB_URL;
let owner: Actor,
  student: Actor,
  other: Actor,
  admin: Actor,
  project: string,
  opportunity: string,
  college: string;
const iso = (hours: number) =>
  new Date(Date.now() + hours * 3600000).toISOString();
before(async () => {
  copyFileSync(
    "../references/convene_sqlite_kit/convene.db",
    resolve(directory, "convene.db"),
  );
  await migrate(resolve(directory, "convene.db"));
  [owner, student, other, admin] = await transaction(async (db) => {
    college = String(
      (await db.prepare("SELECT id FROM colleges LIMIT 1").get())!.id,
    );
    const actors: Actor[] = [];
    for (const name of ["owner", "student", "other", "admin"]) {
      const account = await provision(
        db,
        `${name}@growth.invalid`,
        name,
        null,
        college,
      );
      if (name === "admin")
        await db
          .prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'admin')")
          .run(account.profileId);
      actors.push(await getActor(db, account.authId));
    }
    return actors;
  });
});
const prefs = {
  interests: "technology,learning",
  skills: "programming",
  goals: "collaboration",
  roles: "contributor",
  available_days: "0,1,2,3,4,5,6",
  max_cost: 0,
  max_minutes: 240,
};
test("passport sharing is explicit, verification excludes self and points follow revocation", async () => {
  const x = await mutate(student, "experience", {
    title: "My independent prototype",
    category_id: "technology",
    format: "Project",
    role: "contributor",
    occurred_at: iso(-48),
    responsibilities: "Created an accessible prototype",
    skills: "design,programming",
    achievement: true,
  });
  assert.equal(
    (await passport(student)).experiences[0].verification,
    "self_reported",
  );
  await assert.rejects(() => publicPortfolio(student.profileId));
  await assert.rejects(() => mutate(student, "verify", { id: x.id }));
  await mutate(admin, "verify", { id: x.id });
  await mutate(student, "preferences", {
    ...prefs,
    portfolio_public: true,
    leaderboard_opt_in: true,
  });
  assert.equal(
    (await publicPortfolio(student.profileId)).experiences.length,
    0,
  );
  await mutate(student, "experience-sharing", {
    id: x.id,
    shared: true,
    reflection: "A useful first step",
  });
  const published = await publicPortfolio(student.profileId);
  assert.equal(published.experiences.length, 1);
  assert(!JSON.stringify(published).includes("growth.invalid"));
  assert(!("source_key" in published.experiences[0]));
  assert.equal((await leaderboards(student, false, false))[0].points, 20);
  await mutate(admin, "verify", { id: x.id, revoke: true });
  assert.equal((await leaderboards(student, false, false))[0].points, 0);
  const own = await mutate(admin, "experience", {
    title: "An administrator's own experience",
    category_id: "service",
    format: "Volunteering",
    role: "volunteer",
    occurred_at: iso(-48),
  });
  await assert.rejects(() => mutate(admin, "verify", { id: own.id }));
});
test("project access, owner-only lifecycle and contribution verification are scoped", async () => {
  project = String(
    (
      await mutate(owner, "project", {
        title: "An accessible campus map",
        description: "A focused collaborative campus mapping project.",
        category_id: "technology",
        skills: "programming,design",
        open_roles: "contributor",
      })
    ).id,
  );
  await assert.rejects(() => growthDetail(other, "project", project));
  await mutate(owner, "member", {
    project_id: project,
    email: student.email,
    role: "contributor",
  });
  assert.equal(
    (await growthDetail(student, "project", project)).record.membership,
    "contributor",
  );
  await assert.rejects(() =>
    mutate(student, "project-status", {
      id: project,
      status: "completed",
      visibility: "public",
      published: true,
    }),
  );
  await mutate(student, "project-item", {
    project_id: project,
    kind: "milestone",
    title: "Test with campus users",
    due_at: iso(50),
  });
  const items = (await growthDetail(owner, "project", project)).items;
  assert((await calendarData(student)).some((r) => r.kind === "milestone"));
  await assert.rejects(() =>
    mutate(other, "project-item", {
      project_id: project,
      id: items[0].id,
      status: "done",
    }),
  );
  await assert.rejects(() =>
    mutate(owner, "contribution", {
      project_id: project,
      user_id: student.profileId,
      contribution: "Researched and implemented accessible navigation",
    }),
  );
});
test("opportunity applications reserve capacity atomically and verification creates one experience", async () => {
  opportunity = String(
    (
      await mutate(owner, "opportunity", {
        project_id: project,
        title: "Build the accessible route finder",
        description:
          "Help implement and test a focused campus navigation feature.",
        category_id: "technology",
        kind: "Project role",
        role: "contributor",
        skills: "programming",
        starts_at: iso(24),
        ends_at: iso(26),
        deadline: iso(20),
        capacity: 1,
        minutes: 120,
      })
    ).id,
  );
  await assert.rejects(() => mutate(owner, "apply", { id: opportunity }));
  await mutate(student, "apply", { id: opportunity });
  await mutate(other, "apply", { id: opportunity });
  await assert.rejects(() => mutate(student, "apply", { id: opportunity }));
  const list = (await growthDetail(owner, "opportunity", opportunity))
    .applications;
  const first = list.find((a) => a.user_id === student.profileId)!,
    second = list.find((a) => a.user_id === other.profileId)!;
  await assert.rejects(() =>
    mutate(other, "application", { id: first.id, status: "accepted" }),
  );
  const outcomes = await Promise.allSettled([
    mutate(owner, "application", { id: first.id, status: "accepted" }),
    mutate(owner, "application", { id: second.id, status: "accepted" }),
  ]);
  assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
  const accepted = (
    await growthDetail(owner, "opportunity", opportunity)
  ).applications.find((a) => a.status === "accepted")!;
  await assert.rejects(() =>
    mutate(owner, "application", {
      id: accepted.id,
      status: "completed",
      contribution: "Implemented and tested the feature",
    }),
  );
  await transaction((db) =>
    db
      .prepare(
        "UPDATE growth_opportunities SET starts_at=?,ends_at=? WHERE id=?",
      )
      .run(iso(-3), iso(-1), opportunity),
  );
  await mutate(owner, "application", {
    id: accepted.id,
    status: "completed",
    contribution: "Implemented and tested the feature",
  });
  await assert.rejects(() =>
    mutate(owner, "application", {
      id: accepted.id,
      status: "completed",
      contribution: "Implemented and tested the feature",
    }),
  );
  const count = await read((db) =>
    db
      .prepare(
        "SELECT COUNT(*) n FROM growth_experiences WHERE opportunity_id=?",
      )
      .get(opportunity),
  );
  assert.equal(count!.n, 1);
});
test("feedback requires shared context and supports subject consent and moderation", async () => {
  const data = {
    subject_id: student.profileId,
    context_type: "project",
    context_id: project,
    responsibility: "Interface design",
    contribution: "Created and tested an accessible interface",
    collaboration: "Worked clearly with the team",
    strengths: "Thoughtful design and follow-through",
    next_steps: "Present the results to more users",
  };
  await assert.rejects(() => mutate(other, "feedback", data));
  await assert.rejects(() => mutate(student, "feedback", data));
  await mutate(owner, "feedback", data);
  await assert.rejects(() => mutate(owner, "feedback", data));
  const feedback = (await passport(student)).feedback[0];
  assert.equal((await publicPortfolio(student.profileId)).feedback.length, 0);
  await mutate(student, "feedback-sharing", { id: feedback.id, shared: true });
  assert.equal((await publicPortfolio(student.profileId)).feedback.length, 1);
  await mutate(student, "report", {
    id: feedback.id,
    reason: "Please review the wording of this feedback",
  });
  await assert.rejects(() =>
    mutate(other, "moderate", {
      id: feedback.id,
      kind: "feedback",
      moderation: "blocked",
    }),
  );
  await mutate(admin, "moderate", {
    id: feedback.id,
    kind: "feedback",
    moderation: "blocked",
  });
  assert.equal((await publicPortfolio(student.profileId)).feedback.length, 0);
});
test("completed project contributions cannot be self-awarded or duplicated", async () => {
  await mutate(owner, "project-status", {
    id: project,
    status: "completed",
    visibility: "public",
    published: true,
  });
  await assert.rejects(() =>
    mutate(owner, "contribution", {
      project_id: project,
      user_id: owner.profileId,
      contribution: "I created this project myself",
    }),
  );
  await mutate(owner, "contribution", {
    project_id: project,
    user_id: student.profileId,
    contribution: "Built the accessible interface and documented the findings",
  });
  await mutate(owner, "contribution", {
    project_id: project,
    user_id: student.profileId,
    contribution: "Built the accessible interface and documented the findings",
  });
  const count = await read((db) =>
    db
      .prepare(
        "SELECT COUNT(*) n FROM growth_experiences WHERE project_id=? AND user_id=?",
      )
      .get(project, student.profileId),
  );
  assert.equal(count!.n, 1);
});
test("recommendations explain relevant projects and remove dismissed suggestions", async () => {
  const p = String(
    (
      await mutate(owner, "project", {
        title: "An open research prototype",
        description: "An active collaboration for learning programming.",
        category_id: "technology",
        skills: "programming",
        open_roles: "contributor",
      })
    ).id,
  );
  await mutate(owner, "project-status", {
    id: p,
    status: "active",
    visibility: "public",
    published: true,
  });
  await mutate(other, "preferences", prefs);
  let result = await recommendations(other);
  assert(result.cards.some((c) => c.id === p));
  assert(result.cards.every((c) => c.reasons.length));
  await mutate(other, "reaction", { id: p, kind: "project", reaction: "less" });
  result = await recommendations(other);
  assert(!result.cards.some((c) => c.id === p));
  const rows = await calendarData(student);
  const ics = calendarIcs(rows);
  assert(ics.includes("BEGIN:VCALENDAR"));
  assert(!ics.includes(student.email));
  await mutate(student, "journey", { pathway_id: "build", status: "paused" });
  assert.equal(
    (await read((db) =>
      db
        .prepare("SELECT status FROM growth_journeys WHERE user_id=?")
        .get(student.profileId),
    ))!.status,
    "paused",
  );
});
test("points use caps, exclude self-report and support multiple activity areas", () => {
  const entries = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    user_id: "student",
    verifier_id: "staff",
    category_id: "technology",
    verification: "verified",
    achievement: 1,
    occurred_at: iso(-24),
  }));
  assert.equal(experiencePoints(entries), 30);
  assert.equal(
    experiencePoints(
      entries.map((r) => ({ ...r, verification: "self_reported" })),
    ),
    0,
  );
  assert.equal(
    experiencePoints(
      entries.map((r, i) => ({ ...r, occurred_at: iso(-24 - i * 24) })),
    ),
    50,
  );
});
test("recommendation hard filters reject expiry, capacity, eligibility, cost and schedule conflicts", async () => {
  await mutate(other, "preferences", prefs);
  const base = {
    project_id: project,
    description: "An accessible contribution suitable for a campus student.",
    category_id: "technology",
    kind: "Project role",
    role: "contributor",
    starts_at: iso(72),
    ends_at: iso(74),
    deadline: iso(60),
    capacity: 2,
    minutes: 120,
  };
  // Reopen the project solely inside this isolated test database.
  await mutate(owner, "project-status", {
    id: project,
    status: "active",
    visibility: "public",
    published: true,
  });
  const ids: string[] = [];
  for (const title of [
    "Expired application deadline",
    "Filled contribution role",
    "Department restricted role",
    "Paid contribution role",
    "Conflicting contribution role",
    "Suitable contribution role",
  ])
    ids.push(
      String((await mutate(owner, "opportunity", { ...base, title })).id),
    );
  await transaction(async (db) => {
    await db
      .prepare("UPDATE growth_opportunities SET deadline=? WHERE id=?")
      .run(iso(-1), ids[0]);
    await db
      .prepare("UPDATE growth_opportunities SET capacity=1 WHERE id=?")
      .run(ids[1]);
    await db
      .prepare(
        "INSERT INTO growth_applications(id,opportunity_id,user_id,status,created_at) VALUES(?,?,?,'accepted',?)",
      )
      .run(id(), ids[1], student.profileId, new Date().toISOString());
    await db
      .prepare(
        "UPDATE growth_opportunities SET department='Ineligible department' WHERE id=?",
      )
      .run(ids[2]);
    await db
      .prepare("UPDATE growth_opportunities SET cost=500 WHERE id=?")
      .run(ids[3]);
    await db
      .prepare(
        "UPDATE growth_opportunities SET starts_at=?,ends_at=? WHERE id=?",
      )
      .run(iso(80), iso(82), ids[4]);
    await db
      .prepare(
        "UPDATE growth_opportunities SET starts_at=?,ends_at=? WHERE id=?",
      )
      .run(iso(80), iso(82), ids[1]);
    await db
      .prepare(
        "INSERT INTO growth_applications(id,opportunity_id,user_id,status,created_at) VALUES(?,?,?,'accepted',?)",
      )
      .run(id(), ids[1], other.profileId, new Date().toISOString());
  });
  const result = await recommendations(other);
  for (const key of ids.slice(0, 5))
    assert(!result.cards.some((c) => c.id === key));
  assert(result.cards.some((c) => c.id === ids[5]));
});
test("quota failures preserve metadata and do not silently exceed storage budgets", async () => {
  const old = process.env.UPLOAD_USER_BYTES;
  process.env.UPLOAD_USER_BYTES = "3";
  try {
    await assert.rejects(
      () => transaction((db) => assertUploadQuota(db, student.authId, 4)),
      /allowance/,
    );
  } finally {
    if (old === undefined) delete process.env.UPLOAD_USER_BYTES;
    else process.env.UPLOAD_USER_BYTES = old;
  }
});
test("sample journeys are idempotent, preserve existing records and create no logins", async () => {
  const count = await read((db) =>
    db.prepare("SELECT COUNT(*) n FROM auth_users").get(),
  );
  await transaction((db) => seedGrowth(db));
  await transaction((db) => seedGrowth(db));
  assert.equal(
    (await read((db) => db.prepare("SELECT COUNT(*) n FROM auth_users").get()))!
      .n,
    count!.n,
  );
  assert.equal(
    (await read((db) =>
      db
        .prepare("SELECT COUNT(*) n FROM growth_experiences WHERE is_demo=1")
        .get(),
    ))!.n,
    160,
  );
  assert.equal(
    (await read((db) =>
      db
        .prepare(
          "SELECT COUNT(*) n FROM events WHERE poster_url LIKE '/growth-covers/%'",
        )
        .get(),
    ))!.n,
    48,
  );
  assert.deepEqual(
    await read((db) => db.prepare("PRAGMA foreign_key_check").all()),
    [],
  );
});
