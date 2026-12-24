import "dotenv/config";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { demoPaths } from "./local-demo-guard.mjs";
const p = demoPaths();
if (
  !existsSync(p.marker) ||
  JSON.parse(readFileSync(p.marker, "utf8")).database !== p.database
)
  throw Error("Expected isolated local demo marker");
process.env.DATABASE_URL = `file:${p.database}`;
process.env.NETLIFY_DB_URL = "";
process.env.SMTP_HOST = "";
const { read, transaction } = await import("../src/lib/sqlite");
const { getActor } = await import("../src/lib/authorization");
const { growthMutation: mutate } = await import("../src/lib/growth");
const { transitionEvent } = await import("../src/lib/events");
const actor = async (role: string) =>
  read(async (db) =>
    getActor(
      db,
      String(
        (await db
          .prepare("SELECT id FROM auth_users WHERE email=?")
          .get(`${role}@walkthrough.invalid`))!.id,
      ),
    ),
  );
const [student, owner, peer] = await Promise.all([
  actor("student"),
  actor("organizer"),
  actor("peer"),
]);
const state = JSON.parse(
  readFileSync(join(p.directory, "walkthrough.json"), "utf8"),
);
const marker = join(p.directory, "contributions.json");
if (!existsSync(marker)) {
  const project = String(
    (
      await mutate(owner, "project", {
        title: "Stories of Accessible Campus",
        description:
          "A completed, credited team project turning research into a public campus guide.",
        category_id: "technology",
        skills: "design,storytelling",
        outcomes:
          "A tested illustrated guide with credited student contributions.",
      })
    ).id,
  );
  for (const a of [student, peer])
    await mutate(owner, "member", {
      project_id: project,
      email: a.email,
      role: "contributor",
    });
  await mutate(owner, "project-status", {
    id: project,
    status: "completed",
    visibility: "public",
    published: true,
  });
  await mutate(owner, "contribution", {
    project_id: project,
    user_id: student.profileId,
    contribution:
      "Designed accessible maps, tested navigation and presented the campus guide.",
  });
  const iso = (h: number) => new Date(Date.now() + h * 3600000).toISOString();
  const org = await read((db) =>
    db
      .prepare(
        "SELECT id FROM organizations WHERE name IN('Convene Campus Collective','Convene Demonstration Society') ORDER BY name LIMIT 1",
      )
      .get(),
  );
  const opportunity = String(
    (
      await mutate(owner, "opportunity", {
        organization_id: org!.id,
        title: "The Community Learning Exchange",
        description:
          "A completed contribution helping peers explore accessible digital tools.",
        category_id: "service",
        kind: "Social volunteering",
        role: "volunteer",
        starts_at: iso(96),
        ends_at: iso(98),
        deadline: iso(80),
        capacity: 10,
        minutes: 120,
      })
    ).id,
  );
  await mutate(student, "apply", { id: opportunity });
  const application = await read((db) =>
    db
      .prepare(
        "SELECT id FROM growth_applications WHERE opportunity_id=? AND user_id=?",
      )
      .get(opportunity, student.profileId),
  );
  await mutate(owner, "application", {
    id: application!.id,
    status: "accepted",
  });
  // Only this marked demo database receives simulated historical dates.
  await transaction(async (db) => {
    await db
      .prepare(
        "UPDATE growth_opportunities SET starts_at=?,ends_at=?,deadline=? WHERE id=?",
      )
      .run(iso(-50), iso(-48), iso(-72), opportunity);
    await db
      .prepare(
        "UPDATE events SET starts_at=?,ends_at=?,registration_opens_at=?,registration_closes_at=? WHERE id=?",
      )
      .run(iso(-26), iso(-24), iso(-72), iso(-27), state.events[0]);
    await db
      .prepare(
        "UPDATE growth_experiences SET occurred_at=? WHERE event_id=? AND verification='attendance'",
      )
      .run(iso(-26), state.events[0]);
  });
  await transitionEvent(owner, state.events[0], "completed");
  await mutate(owner, "application", {
    id: application!.id,
    status: "completed",
    contribution:
      "Facilitated accessible learning activities and documented participant feedback.",
  });
  writeFileSync(marker, JSON.stringify({ project, opportunity }, null, 2));
}
console.log(
  "Completed project, verified opportunity and historical attendance are ready in the isolated demo.",
);
