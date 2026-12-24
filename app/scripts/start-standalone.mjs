import { existsSync, mkdirSync, copyFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
  throw new Error(
    "Supply AUTH_SECRET (at least 32 random characters) through the host environment.",
  );
if (!process.env.DATABASE_URL?.startsWith("file:"))
  throw new Error(
    "This lean startup supports local SQLite. Supply DATABASE_URL=file:/persistent/path/convene.db.",
  );
const path = resolve(process.env.DATABASE_URL.slice(5));
mkdirSync(dirname(path), { recursive: true });
if (!existsSync(path)) {
  const fixture = [
    "references/convene_sqlite_kit/convene.db",
    "../references/convene_sqlite_kit/convene.db",
  ]
    .map((p) => resolve(p))
    .find(existsSync);
  if (!fixture) throw new Error("Preserved initialization database missing.");
  copyFileSync(fixture, path);
}
const { migrate } = await import("./migrate.mjs");
await migrate(path);
// A clean production baseline has no fictional colleges. Signup requires one
// real campus choice, supplied explicitly by the operator on first startup.
const db = new DatabaseSync(path);
try {
  if (db.prepare("SELECT COUNT(*) AS count FROM colleges").get().count === 0) {
    const name = process.env.CONVENE_COLLEGE_NAME?.trim();
    const city = process.env.CONVENE_COLLEGE_CITY?.trim();
    if (!name || name.length > 120 || !city || city.length > 120)
      throw new Error(
        "A new production database requires CONVENE_COLLEGE_NAME and CONVENE_COLLEGE_CITY to enable signup.",
      );
    db.prepare(
      "INSERT INTO colleges(id,name,city,is_demo) VALUES(?,?,?,0)",
    ).run(randomUUID(), name, city);
  }
} finally {
  db.close();
}
const child = spawn(process.execPath, ["server.js"], {
  stdio: "inherit",
  env: process.env,
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code || 0));
