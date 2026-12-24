import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import { demoPaths } from "./local-demo-guard.mjs";
import { generateCatalogueArt } from "./catalogue-art";
import { categoryId, categories } from "../src/lib/categories";
const paths = demoPaths();
if (
  !existsSync(paths.marker) ||
  JSON.parse(readFileSync(paths.marker, "utf8")).kind !==
    "convene-isolated-local-demo"
)
  throw Error("Initialize the isolated demo first.");
process.env.DATABASE_URL = `file:${paths.database}`;
process.env.NETLIFY_DB_URL = "";
const { transaction } = await import("../src/lib/sqlite");
const covers = await generateCatalogueArt();
await transaction(async (db) => {
  for (const cover of covers)
    await db
      .prepare(
        "UPDATE events SET title=?,poster_url=?,description=? WHERE id=? AND organization_id IN(SELECT id FROM organizations WHERE is_demo=1)",
      )
      .run(
        cover.title,
        cover.url,
        `Explore ${categories.find((c) => c[0] === cover.category)![1]} at ${cover.title}. Join a practical session with guided exploration, shared work and a short reflection.`,
        cover.eventId,
      );
  const legacy = await db
    .prepare(
      "SELECT e.id,e.title,e.category FROM events e JOIN organizations o ON o.id=e.organization_id WHERE o.is_demo=1 ORDER BY e.id",
    )
    .all();
  const words = [
    "Commons",
    "Courtyard",
    "Discovery",
    "Exchange",
    "Collective",
    "Studio",
    "Fieldnotes",
    "Open House",
    "Practice",
    "Perspectives",
    "Gathering",
    "Lab",
    "Circle",
    "Forum",
    "Workshop",
    "Festival",
    "Field Day",
    "Showcase",
    "Assembly",
    "Retreat",
    "Meetup",
    "Challenge",
    "Sessions",
    "Symposium",
    "Explorations",
    "Weekender",
    "Salon",
    "Makers",
    "Roundtable",
    "Showtime",
  ];
  const categoryNames: Record<string, string> = {
    technology: "Creative Engineering",
    sports: "Campus Athletics",
    creative: "Visual Storytelling",
    performance: "New Voices",
    leadership: "Student Leadership",
    service: "Community Action",
    crew: "Festival Production",
    learning: "Practical Learning",
    enterprise: "Student Enterprise",
    research: "Open Science",
    community: "Campus Connections",
    culture: "Cultural Heritage",
  };
  const seen: Record<string, number> = {};
  for (const e of legacy) {
    if (covers.some((c) => c.eventId === e.id)) continue;
    const c = categoryId(e.category),
      index = seen[c] || 0,
      cover = covers.find((x) => x.category === c)!;
    const title = `${categoryNames[c]} ${words[index % words.length]}`;
    seen[c] = index + 1;
    await db
      .prepare("UPDATE events SET title=?,poster_url=? WHERE id=?")
      .run(title, cover.url, e.id);
  }
  const live = await db
    .prepare(
      "SELECT e.id,e.category FROM events e JOIN organizations o ON o.id=e.organization_id WHERE o.name IN('Convene Campus Collective','Convene Demonstration Society')",
    )
    .all();
  for (const e of live)
    await db
      .prepare("UPDATE events SET poster_url=? WHERE id=?")
      .run(
        covers.find((c) => c.category === categoryId(e.category))!.url,
        e.id,
      );
});
const { read } = await import("../src/lib/sqlite");
const extra = await read((db) =>
  db
    .prepare(
      "SELECT e.id eventId,e.title,e.category FROM events e JOIN organizations o ON o.id=e.organization_id WHERE o.is_demo=1 OR o.name IN('Convene Campus Collective','Convene Demonstration Society')",
    )
    .all(),
);
const all = await generateCatalogueArt(
  extra
    .filter((e) => !covers.some((c) => c.eventId === e.eventId))
    .map((e) => ({
      eventId: String(e.eventId),
      title: String(e.title),
      category: categoryId(e.category),
    })),
);
await transaction(async (db) => {
  for (const cover of all)
    await db
      .prepare("UPDATE events SET poster_url=?,description=? WHERE id=?")
      .run(
        cover.url,
        `Take part in ${cover.title}. Practise with a small group, share your contribution and reflect on your next step.`,
        cover.eventId,
      );
});

console.log(
  "Refreshed isolated demo catalogue only; existing IDs, registrations and evidence retained.",
);
