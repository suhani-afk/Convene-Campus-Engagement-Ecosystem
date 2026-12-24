import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { demoPaths } from "./local-demo-guard.mjs";
import { renderCataloguePosters, type PosterEvent } from "./catalogue-art";

const paths = demoPaths();
if (
  !existsSync(paths.marker) ||
  JSON.parse(readFileSync(paths.marker, "utf8")).kind !==
    "convene-isolated-local-demo"
)
  throw Error("Initialize the isolated local demo first.");

const db = new DatabaseSync(paths.database, { readOnly: true });
try {
  const events = db
    .prepare(
      "SELECT e.id eventId,e.title,e.category,e.poster_url url,e.starts_at startsAt FROM events e JOIN organizations o ON o.id=e.organization_id WHERE o.is_demo=1 OR o.name IN('Convene Campus Collective','Convene Demonstration Society') ORDER BY e.starts_at,e.title",
    )
    .all() as PosterEvent[];
  if (!events.length) throw Error("No demo events found.");
  if (
    events.some(
      (event) => !/^\/growth-covers\/[a-z0-9-]+\.webp$/.test(event.url || ""),
    )
  )
    throw Error(
      "A demo event has no local poster path; refusing to replace uploaded images.",
    );
  const records = await renderCataloguePosters(events);
  console.log(
    `Refreshed ${records.length} original event posters for the isolated demo.`,
  );
  console.log(
    `Total poster bytes: ${records.reduce((sum, poster) => sum + poster.bytes, 0)}.`,
  );
} finally {
  db.close();
}
