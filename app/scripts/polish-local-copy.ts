import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { demoPaths } from "./local-demo-guard.mjs";
import { eventDescription } from "../src/lib/event-copy";

const paths = demoPaths();
if (
  !existsSync(paths.marker) ||
  JSON.parse(readFileSync(paths.marker, "utf8")).kind !==
    "convene-isolated-local-demo"
)
  throw Error("Refusing to edit an unmarked database.");

const database = new DatabaseSync(paths.database);
database.exec("PRAGMA busy_timeout=10000");
const backupDir = join(paths.directory, "backups");
const backup = join(backupDir, "before-copy-polish.db");
mkdirSync(backupDir, { recursive: true });
if (!existsSync(backup))
  database.exec(`VACUUM INTO '${backup.replaceAll("'", "''")}'`);

const names: Record<string, string> = {
  student: "Suhani",
  organizer: "Aarav Mehta",
  administrator: "Nina Kapoor",
  peer: "Mira Das",
  mentor: "Rohan Sen",
  teammate: "Tara Iyer",
};

try {
  database.exec("BEGIN IMMEDIATE");
  for (const [role, name] of Object.entries(names))
    database
      .prepare(
        "UPDATE users SET display_name=? WHERE email=? AND display_name LIKE '%Local Demo%'",
      )
      .run(name, `${role}@walkthrough.invalid`);

  database
    .prepare(
      "UPDATE organizations SET name=replace(name,' (Demo)',''),description='A student society for shared projects, learning and campus activities.' WHERE is_demo=1 AND name LIKE '% Society (Demo)'",
    )
    .run();
  database
    .prepare(
      "UPDATE organizations SET name='Convene Campus Collective',description='A campus society for technology, creativity and community involvement.' WHERE name='Convene Demonstration Society'",
    )
    .run();
  database
    .prepare(
      "UPDATE organizations SET description='A student organization for campus activities and shared interests.' WHERE is_demo=1 AND description LIKE 'Fictional demonstration organization:%'",
    )
    .run();
  database
    .prepare(
      "UPDATE organizations SET description='A campus organization awaiting administrative review.' WHERE description='A pending local demo organization awaiting administrative review.'",
    )
    .run();

  const events = database
    .prepare(
      "SELECT e.id,e.description FROM events e JOIN organizations o ON o.id=e.organization_id WHERE o.is_demo=1 OR o.name='Convene Campus Collective'",
    )
    .all() as { id: string; description: string }[];
  const updateEvent = database.prepare(
    "UPDATE events SET description=? WHERE id=?",
  );
  for (const event of events) {
    const clean = eventDescription(event.description);
    if (clean !== event.description) updateEvent.run(clean, event.id);
  }

  for (const statement of [
    "UPDATE growth_projects SET description='A team project that continues after a campus event, with credited contributions and documented learning.' WHERE is_demo=1 AND description='A fictional team project that continues after a campus event, with credited contributions and documented learning.'",
    "UPDATE growth_opportunities SET description='A role with defined responsibilities and an opportunity to learn alongside a small student team.' WHERE description='A fictional role with defined responsibilities and an opportunity to learn alongside a small student team.'",
    "UPDATE growth_opportunities SET description='Join a small team for a focused contribution and practical learning.' WHERE description='Join a small team for a focused contribution. All activity here is part of the isolated local demo.'",
    "UPDATE growth_opportunities SET description='Help peers explore accessible digital tools.' WHERE description='A simulated completed contribution helping peers explore accessible digital tools.'",
    "UPDATE growth_members SET contribution='Research, collaboration and practical delivery.' WHERE contribution='Simulated contribution: research, collaboration and practical delivery.'",
    "UPDATE growth_project_items SET body='Team milestone with feedback and reflection.' WHERE body='Simulated team milestone with feedback and reflection.'",
    "UPDATE growth_experiences SET responsibilities=replace(responsibilities,'Simulated responsibility: ','') WHERE responsibilities LIKE 'Simulated responsibility: %'",
    "UPDATE growth_experiences SET responsibilities=replace(responsibilities,'Simulated contribution: ','') WHERE responsibilities LIKE 'Simulated contribution: %'",
    "UPDATE growth_experiences SET responsibilities=replace(responsibilities,'Simulated local demo: ','') WHERE responsibilities LIKE 'Simulated local demo: %'",
    "UPDATE growth_experiences SET outcome='A practical contribution and a reflection on what to explore next.' WHERE outcome='Simulated outcome: a practical contribution and a reflection on what to explore next.'",
    "UPDATE growth_feedback SET responsibility='Team responsibility' WHERE responsibility='Simulated team responsibility'",
    "UPDATE notifications SET title='Campus update' WHERE title='Convene demo notification'",
    "UPDATE notifications SET body='Explore a campus activity or revisit your journey.' WHERE body='This is fictional demonstration content.'",
    "UPDATE notifications SET body=replace(body,'Convene Demonstration Society','Convene Campus Collective') WHERE body LIKE '%Convene Demonstration Society%'",
    "UPDATE growth_reports SET reason='A report submitted for review by the moderation team.' WHERE reason='Simulated report for demonstrating the moderation workflow.'",
  ])
    database.prepare(statement).run();
  database.exec("COMMIT");
  console.log(`Polished local presentation copy for ${events.length} events.`);
} catch (error) {
  database.exec("ROLLBACK");
  throw error;
} finally {
  database.close();
}
