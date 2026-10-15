import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import "dotenv/config";
const db = new DatabaseSync(
  resolve(
    (process.env.DATABASE_URL || "file:./data/convene.db").replace(
      /^file:/,
      "",
    ),
  ),
  { readOnly: true },
);
for (const { name } of db
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  )
  .all())
  for (const c of db
    .prepare(`PRAGMA table_info(${name})`)
    .all()
    .filter((c) => c.pk))
    if (
      db.prepare(`SELECT 1 FROM ${name} WHERE ${c.name} IS NULL LIMIT 1`).get()
    )
      throw new Error(
        `Nullable primary key values exist in ${name}; manual review required.`,
      );
db.close();
const cli = resolve("node_modules/prisma/build/index.js");
const pull = spawnSync(process.execPath, [cli, "db", "pull"], {
  stdio: "inherit",
});
if (pull.status) process.exit(pull.status);
let schema = readFileSync("prisma/schema.prisma", "utf8");
schema = schema
  .replace(/(\b(?:id|user_id)\s+)String\?(\s+@id)/g, "$1String$2")
  .replace(/ @ignore/g, "")
  .replace(/^\s*@@ignore\r?\n/gm, "")
  .replace(
    /^\/\/\/ The underlying table does not contain a valid unique identifier.*\r?\n/gm,
    "",
  );
writeFileSync("prisma/schema.prisma", schema);
const generated = spawnSync(process.execPath, [cli, "generate"], {
  stdio: "inherit",
});
process.exit(generated.status || 0);
