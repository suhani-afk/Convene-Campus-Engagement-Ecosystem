import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { databasePath } from "./migrate.mjs";
const sourcePath = "../references/convene_sqlite_kit/convene.db";
const source = new DatabaseSync(sourcePath, { readOnly: true }),
  active = new DatabaseSync(databasePath, { readOnly: true });
const tables = [];
for (const { name } of source
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  )
  .all()) {
  const rows = source.prepare(`SELECT * FROM ${name}`).all(),
    original = new Set(rows.map((r) => JSON.stringify(r))),
    actual = new Set(
      active
        .prepare(`SELECT ${Object.keys(rows[0]).join(",")} FROM ${name}`)
        .all()
        .map((r) => JSON.stringify(r)),
    );
  const missing = [...original].filter((r) => !actual.has(r));
  if (missing.length)
    throw new Error(
      `${name}: ${missing.length} original rows changed or missing.`,
    );
  tables.push({ table: name, preserved: rows.length });
}
const report = {
  sourceSha256: createHash("sha256")
    .update(readFileSync(sourcePath))
    .digest("hex"),
  activeDatabase: databasePath,
  tables,
  integrity: active.prepare("PRAGMA integrity_check").all(),
  foreignKeys: active.prepare("PRAGMA foreign_key_check").all(),
  authenticatedAccounts: Number(
    active.prepare("SELECT COUNT(*) n FROM auth_users").get().n,
  ),
};
writeFileSync(
  "../docs/data-preservation.json",
  JSON.stringify(report, null, 2),
);
source.close();
active.close();
console.log(JSON.stringify(report, null, 2));
