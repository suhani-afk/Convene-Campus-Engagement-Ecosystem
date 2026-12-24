import "dotenv/config";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { demoPaths } from "./local-demo-guard.mjs";

const paths = demoPaths();
if (
  !existsSync(paths.marker) ||
  JSON.parse(readFileSync(paths.marker, "utf8")).database !== paths.database
)
  throw Error("Expected the isolated local demo database");
process.env.DATABASE_URL = `file:${paths.database}`;
process.env.NETLIFY_DB_URL = "";
process.env.SMTP_HOST = "";

const { read } = await import("../src/lib/sqlite");
const { getActor } = await import("../src/lib/authorization");
const { growthMutation: mutate } = await import("../src/lib/growth");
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
const student = await actor("student");
const admin = await actor("administrator");
const records = [
  [
    "sports",
    "Intercollege Relay Meet",
    "participant",
    "Practised team coordination in a campus relay and helped plan the handover sequence.",
    true,
  ],
  [
    "performance",
    "Open Mic Ensemble",
    "participant",
    "Performed with a small group and practised stage confidence and listening.",
    false,
  ],
  [
    "leadership",
    "Campus Policy Debate",
    "speaker",
    "Presented an argument, responded to questions and helped summarise the discussion.",
    true,
  ],
  [
    "crew",
    "Festival Production Crew",
    "volunteer",
    "Prepared the venue, guided visitors and supported the event schedule.",
    false,
  ],
  [
    "learning",
    "Design Systems Workshop",
    "participant",
    "Explored accessible components and applied them to a small interface exercise.",
    false,
  ],
  [
    "enterprise",
    "Student Venture Pitch",
    "contributor",
    "Developed a prototype story and presented the team's idea to peers.",
    true,
  ],
  [
    "research",
    "Water Quality Field Study",
    "contributor",
    "Collected observations, checked measurements and documented the findings.",
    false,
  ],
  [
    "community",
    "Peer Connections Forum",
    "mentor",
    "Helped new students find collaborators and shared practical campus resources.",
    false,
  ],
  [
    "culture",
    "Heritage Night Celebration",
    "volunteer",
    "Helped coordinate performances and welcomed participants from campus groups.",
    true,
  ],
] as const;

for (const [
  index,
  [category_id, title, role, responsibilities, achievement],
] of records.entries()) {
  const existing = await read((db) =>
    db
      .prepare(
        "SELECT id,verification FROM growth_experiences WHERE user_id=? AND title=? LIMIT 1",
      )
      .get(student.profileId, title),
  );
  const id =
    existing?.id ||
    (
      await mutate(student, "experience", {
        title,
        category_id,
        format:
          category_id === "learning"
            ? "Workshop"
            : category_id === "sports"
              ? "Competition"
              : "Campus activity",
        role,
        occurred_at: new Date(
          Date.now() - (25 + index * 13) * 86400000,
        ).toISOString(),
        responsibilities,
        outcome: achievement
          ? "Completed a documented milestone with the campus team."
          : "Documented a practical contribution and a next step.",
        skills: "teamwork,communication",
        achievement,
      })
    ).id;
  if (!existing || existing.verification === "self_reported")
    await mutate(admin, "verify", { id });
}
writeFileSync(
  join(paths.directory, "botanical-demo.json"),
  JSON.stringify(
    { titles: records.map((r) => r[1]), simulated: true },
    null,
    2,
  ),
);
console.log(
  "Botanical category walkthrough is ready in the isolated local demo.",
);
