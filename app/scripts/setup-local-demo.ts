import "dotenv/config";
import {
  existsSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { demoPaths } from "./local-demo-guard.mjs";
const paths = demoPaths();
if (existsSync(paths.database) && !existsSync(paths.marker))
  throw Error("Refusing to alter an unmarked existing database.");
if (existsSync(paths.marker)) {
  const marker = JSON.parse(readFileSync(paths.marker, "utf8"));
  if (
    marker.kind !== "convene-isolated-local-demo" ||
    marker.database !== paths.database
  )
    throw Error("Unexpected demo environment marker.");
}
mkdirSync(paths.directory, { recursive: true });
mkdirSync(join(paths.directory, "uploads"), { recursive: true });
writeFileSync(
  paths.marker,
  JSON.stringify(
    { kind: "convene-isolated-local-demo", database: paths.database },
    null,
    2,
  ),
);
if (!existsSync(paths.database))
  copyFileSync(
    resolve("../references/convene_sqlite_kit/convene.db"),
    paths.database,
  );
process.env.DATABASE_URL = `file:${paths.database}`;
process.env.NETLIFY_DB_URL = "";
process.env.SMTP_HOST = "";
process.env.UPLOAD_STORAGE = "";
const { migrate } = await import("./migrate.mjs");
await migrate(paths.database);
const { transaction, read, id, audit } = await import("../src/lib/sqlite");
const { provision, hashPassword } = await import("../src/lib/accounts");
const { getActor } = await import("../src/lib/authorization");
const { seedGrowth } = await import("./seed-growth");
const { growthMutation: mutate } = await import("../src/lib/growth");
const { requestOrganization, administer } =
  await import("../src/lib/management");
const { saveEvent, transitionEvent } = await import("../src/lib/events");
const { registerForEvent, ownedTicket, checkIn } =
  await import("../src/lib/registrations");
const roles = [
  "student",
  "organizer",
  "administrator",
  "peer",
  "mentor",
  "teammate",
];
const displayNames: Record<string, string> = {
  student: "Suhani",
  organizer: "Aarav Mehta",
  administrator: "Nina Kapoor",
  peer: "Mira Das",
  mentor: "Rohan Sen",
  teammate: "Tara Iyer",
};
type Credential = { email: string; password: string };
const credentials: Record<string, Credential> = existsSync(paths.credentials)
  ? JSON.parse(readFileSync(paths.credentials, "utf8"))
  : Object.fromEntries(
      roles.map((role) => [
        role,
        {
          email: `${role}@walkthrough.invalid`,
          password: randomBytes(24).toString("base64url"),
        },
      ]),
    );
writeFileSync(paths.credentials, JSON.stringify(credentials, null, 2), {
  mode: 0o600,
});
await transaction((db) => seedGrowth(db));
const college = await read((db) =>
  db.prepare("SELECT id FROM colleges ORDER BY id LIMIT 1").get(),
);
const actors: Record<string, Awaited<ReturnType<typeof getActor>>> = {};
for (const role of roles) {
  const c = credentials[role],
    hash = await hashPassword(c.password);
  actors[role] = await transaction(async (db) => {
    let account = await db
      .prepare("SELECT id FROM auth_users WHERE email=?")
      .get(c.email);
    if (!account) {
      const created = await provision(
        db,
        c.email,
        displayNames[role],
        hash,
        String(college!.id),
        true,
      );
      account = { id: created.authId };
    }
    if (role === "administrator")
      await db
        .prepare(
          "INSERT OR IGNORE INTO user_roles(user_id,role) VALUES(?,'admin')",
        )
        .run((await getActor(db, String(account.id))).profileId);
    return getActor(db, String(account.id));
  });
}
const student = actors.student,
  organizer = actors.organizer,
  admin = actors.administrator,
  peer = actors.peer;
let org = await read((db) =>
  db
    .prepare(
      "SELECT id FROM organizations WHERE name IN('Convene Campus Collective','Convene Demonstration Society') ORDER BY name LIMIT 1",
    )
    .get(),
);
if (!org) {
  const key = await requestOrganization(organizer, {
    name: "Convene Campus Collective",
    category: "Technology",
    description:
      "A campus society for technology, creativity and community involvement.",
  });
  await administer(admin, {
    operation: "organization",
    organizationId: key,
    approved: true,
  });
  org = { id: key };
}
const iso = (hours: number) =>
  new Date(Date.now() + hours * 3600000).toISOString();
const venue = await read((db) =>
  db
    .prepare("SELECT id FROM venues WHERE college_id=? LIMIT 1")
    .get(college!.id),
);
const eventTitles = [
  "Design for Everyone Studio",
  "Robotics After Hours",
  "Lens and Light Walk",
  "Neighbourhood Makers Festival",
  "Student Ideas Assembly",
  "The Community Repair Café",
];
const events: string[] = [];
for (let i = 0; i < eventTitles.length; i++) {
  let event = await read((db) =>
    db
      .prepare("SELECT id FROM events WHERE title=? AND organization_id=?")
      .get(eventTitles[i], org!.id),
  );
  if (!event) {
    const key = await saveEvent(organizer, {
      organizationId: org!.id,
      title: eventTitles[i],
      description:
        "Explore practical ideas, collaborate with peers and create evidence of your contribution.",
      category: i === 2 ? "creative" : "technology",
      format: i === 0 ? "Workshop" : "Campus event",
      skills: "design,teamwork",
      venueId: venue!.id,
      startsAt: iso(i === 0 ? 1 : 48 + i * 24),
      endsAt: iso(i === 0 ? 3 : 50 + i * 24),
      registrationOpensAt: iso(-72),
      registrationClosesAt: iso(i === 0 ? 0.5 : 40 + i * 24),
      capacity: 30,
      status: i === 4 ? "draft" : "published",
    });
    event = { id: key };
  }
  events.push(String(event.id));
}
async function ensureRegistration(actor: typeof student, event: string) {
  const existing = await read((db) =>
    db
      .prepare(
        "SELECT t.id FROM registrations r JOIN tickets t ON t.registration_id=r.id WHERE r.user_id=? AND r.event_id=? AND r.status='confirmed'",
      )
      .get(actor.profileId, event),
  );
  return existing
    ? String(existing.id)
    : (await registerForEvent(actor, event)).ticketId;
}
for (const actor of [student, peer, actors.teammate]) {
  const ticket = await ensureRegistration(actor, events[0]);
  const checked = await read((db) =>
    db.prepare("SELECT id FROM attendance WHERE ticket_id=?").get(ticket),
  );
  if (!checked)
    await checkIn(
      organizer,
      events[0],
      `convene:${(await ownedTicket(actor, ticket)).credential}`,
    );
}
await ensureRegistration(student, events[1]);
await ensureRegistration(peer, events[1]);
for (const actor of [student, peer, actors.teammate])
  await mutate(actor, "preferences", {
    interests: "technology,creative,service",
    skills: "design,programming,storytelling",
    goals: "Create something useful with a team",
    roles: "contributor,volunteer",
    available_days: "0,1,2,3,4,5,6",
    max_cost: 0,
    max_minutes: 240,
    portfolio_public: true,
    leaderboard_opt_in: true,
  });
// Local marker makes reruns non-destructive. Dates and credential hashes remain stable.
const statePath = join(paths.directory, "walkthrough.json");
if (!existsSync(statePath)) {
  const project = String(
    (
      await mutate(organizer, "project", {
        title: "Campus Without Barriers",
        description:
          "A collaborative accessibility map that continues beyond the Design for Everyone workshop.",
        category_id: "technology",
        event_id: events[0],
        skills: "design,programming",
        objectives: "Map accessible routes and publish a tested guide.",
        open_roles: "Design and research contributors",
      })
    ).id,
  );
  for (const a of [student, peer, actors.teammate])
    await mutate(organizer, "member", {
      project_id: project,
      email: a.email,
      role: "contributor",
    });
  await mutate(organizer, "project-status", {
    id: project,
    status: "active",
    visibility: "public",
    published: true,
  });
  await mutate(student, "project-item", {
    project_id: project,
    kind: "milestone",
    title: "Test the accessible route with campus users",
    due_at: iso(96),
  });
  await mutate(student, "project-item", {
    project_id: project,
    kind: "task",
    title: "Review entrance accessibility",
    body: "Check door width and step-free access with the team.",
  });
  await mutate(peer, "project-item", {
    project_id: project,
    kind: "update",
    title: "Prototype ready for peer review",
    body: "Our initial guide is ready. Next we will test it with users.",
  });
  const opps: string[] = [];
  for (const [i, title] of [
    "Community Repair Café Crew",
    "Campus Map Research Partner",
    "Welcome Week Storytelling Team",
  ].entries())
    opps.push(
      String(
        (
          await mutate(organizer, "opportunity", {
            organization_id: org!.id,
            project_id: project,
            title,
            description:
              "Join a small team for a focused contribution and practical learning.",
            category_id: i === 0 ? "service" : "technology",
            kind: i === 0 ? "Social volunteering" : "Project role",
            role: "volunteer",
            skills: "teamwork,design",
            learning: "Practise facilitation and community collaboration",
            starts_at: iso(120 + i * 24),
            ends_at: iso(122 + i * 24),
            deadline: iso(100 + i * 24),
            capacity: 8,
            minutes: 120,
          })
        ).id,
      ),
    );
  for (const key of opps.slice(0, 2))
    await mutate(student, "apply", { id: key });
  const application = await read((db) =>
    db
      .prepare(
        "SELECT id FROM growth_applications WHERE opportunity_id=? AND user_id=?",
      )
      .get(opps[0], student.profileId),
  );
  await mutate(organizer, "application", {
    id: application!.id,
    status: "accepted",
  });
  await mutate(student, "reaction", {
    id: opps[2],
    kind: "opportunity",
    reaction: "save",
  });
  await mutate(student, "journey", { pathway_id: "build", status: "active" });
  const titles = [
    "Build for Accessibility Workshop",
    "A Personal Wayfinding Prototype",
    "Team Research in the Courtyard",
    "Campus Design Showcase",
    "Neighbourhood Learning Circle",
    "Photography for Community Stories",
    "Student Research Exchange",
    "Creative Coding Studio",
    "Open Lab Practice Session",
    "The Campus Sustainability Challenge",
    "Peer Mentoring at the Commons",
    "Weekend Sports Collective",
    "Storytelling through Data",
    "A Festival Welcome Team",
    "Community Garden Restoration",
    "Designing a Learning Kit",
    "The Student Makers Exhibition",
    "A Reflection on New Interests",
  ];
  for (let i = 0; i < titles.length; i++) {
    const x = await mutate(student, "experience", {
      title: titles[i],
      category_id:
        i < 4 || i % 3 === 0
          ? "technology"
          : i % 3 === 1
            ? "creative"
            : "service",
      format:
        i === 0
          ? "Workshop"
          : i === 3
            ? "Showcase"
            : i % 2
              ? "Project"
              : "Volunteering",
      role:
        i % 3 === 0 ? "contributor" : i % 3 === 1 ? "volunteer" : "participant",
      occurred_at: iso(-24 * (15 + i * 5)),
      responsibilities:
        i === 2
          ? "Worked with a team to test an accessible prototype"
          : "Collaborated with peers and documented practical learning.",
      outcome:
        i === 3
          ? "Presented a tested prototype at the campus showcase"
          : "A documented outcome and a clear next step.",
      skills: i % 2 ? "design,storytelling" : "programming,teamwork",
      achievement: i === 3 || i === 10,
    });
    if (i < 17) await mutate(admin, "verify", { id: x.id });
    await mutate(student, "experience-sharing", {
      id: x.id,
      shared: i < 12,
      reflection:
        "I learned from trying an unfamiliar responsibility and want to practise with others.",
    });
  }
  await mutate(peer, "feedback", {
    subject_id: student.profileId,
    context_type: "project",
    context_id: project,
    responsibility: "Accessibility research",
    contribution: "Designed clear navigation and tested it with peers",
    collaboration: "Listened carefully and documented decisions",
    strengths: "Thoughtful design and dependable collaboration",
    next_steps: "Present the findings to campus users",
  });
  const feedback = await read((db) =>
    db
      .prepare(
        "SELECT id FROM growth_feedback WHERE subject_id=? AND author_id=?",
      )
      .get(student.profileId, peer.profileId),
  );
  await mutate(student, "feedback-sharing", { id: feedback!.id, shared: true });
  await mutate(student, "report", {
    id: feedback!.id,
    reason: "A report submitted for review by the moderation team.",
  });
  await transitionEvent(organizer, events[3], "cancelled");
  await requestOrganization(actors.mentor, {
    name: "The Campus Changemakers Circle",
    category: "Social",
    description: "A campus organization awaiting administrative review.",
  });
  await transaction(async (db) => {
    await db
      .prepare(
        "INSERT INTO notifications(id,user_id,kind,title,body,is_read,created_at) VALUES(?,?,? ,?,?,0,?)",
      )
      .run(
        id(),
        student.profileId,
        "journey",
        "Your next chapter is ready",
        "Explore your roadmap, upcoming workshop and accepted volunteer commitment.",
        new Date().toISOString(),
      );
    await audit(
      db,
      admin.profileId,
      "local-demo.initialized",
      "environment",
      student.profileId,
      { simulated: true },
    );
  });
  writeFileSync(
    statePath,
    JSON.stringify(
      { project, events, opportunities: opps, student: student.profileId },
      null,
      2,
    ),
  );
}
console.log(
  `Isolated demo ready. Credentials: ${paths.credentials}. Start with npm run demo:local. Normal application data was not opened for writing.`,
);
