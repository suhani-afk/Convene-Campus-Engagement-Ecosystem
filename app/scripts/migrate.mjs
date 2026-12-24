import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import "dotenv/config";

export const databasePath = resolve(
  (process.env.DATABASE_URL || "file:./data/convene.db").replace(/^file:/, ""),
);
export async function migrate(path = databasePath) {
  if (!existsSync(path))
    throw new Error("Database missing. Run npm run setup first.");
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000;");
  const folders = readdirSync("prisma/migrations", { withFileTypes: true })
    .filter((x) => x.isDirectory())
    .map((x) => x.name)
    .sort();
  const hasHistory = !!db
    .prepare("SELECT name FROM sqlite_master WHERE name='_prisma_migrations'")
    .get();
  const history = hasHistory
    ? db
        .prepare(
          "SELECT migration_name, checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL",
        )
        .all()
    : [];
  const pending = folders.filter(
    (name) => !history.some((h) => h.migration_name === name),
  );
  const equivalentChecksum = (name, expected) => {
    const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8");
    const lf = sql.replace(/\r\n/g, "\n");
    return [sql, lf, lf.replace(/\n/g, "\r\n")].some(
      (value) => createHash("sha256").update(value).digest("hex") === expected,
    );
  };
  for (const h of history) {
    if (
      folders.includes(h.migration_name) &&
      !equivalentChecksum(h.migration_name, h.checksum)
    )
      throw new Error(`Applied migration changed: ${h.migration_name}`);
  }
  if (!pending.length) {
    db.close();
    console.log("Database migrations are current.");
    return;
  }
  const backupDir = resolve(dirname(path), "backups");
  mkdirSync(backupDir, { recursive: true });
  const target = resolve(
    backupDir,
    `convene-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.db`,
  );
  await backup(db, target);
  console.log(`Database backup: ${target}`);
  db.exec(`CREATE TABLE IF NOT EXISTS _prisma_migrations (
    id TEXT PRIMARY KEY NOT NULL, checksum TEXT NOT NULL, finished_at DATETIME,
    migration_name TEXT NOT NULL, logs TEXT, rolled_back_at DATETIME,
    started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, applied_steps_count INTEGER NOT NULL DEFAULT 0
  )`);
  for (const name of pending) {
    const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8");
    db.exec("BEGIN IMMEDIATE");
    try {
      if (name === "00000000000000_existing_schema") {
        if (
          !db
            .prepare("SELECT name FROM sqlite_master WHERE name='colleges'")
            .get()
        )
          throw new Error(
            "The baseline requires the supplied Convene database.",
          );
        const expected = [
          "colleges",
          "users",
          "user_roles",
          "organizations",
          "organization_members",
          "venues",
          "events",
          "registrations",
          "tickets",
          "attendance",
          "notifications",
          "notification_preferences",
          "audit_logs",
        ];
        for (const table of expected) {
          if (
            !db
              .prepare(
                "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
              )
              .get(table)
          )
            throw new Error(`Baseline missing table: ${table}`);
          const keys = db
            .prepare(`PRAGMA table_info(${table})`)
            .all()
            .filter((c) => c.pk)
            .map((c) => c.name);
          for (const key of keys)
            if (
              db
                .prepare(`SELECT 1 FROM ${table} WHERE ${key} IS NULL LIMIT 1`)
                .get()
            )
              throw new Error(
                `Cannot map a nullable primary key in ${table}. Review the database before continuing.`,
              );
        }
      } else db.exec(sql);
      const checksum = createHash("sha256").update(sql).digest("hex");
      db.prepare(
        "INSERT INTO _prisma_migrations (id,checksum,finished_at,migration_name,applied_steps_count) VALUES(?,?,?,?,1)",
      ).run(randomUUID(), checksum, new Date().toISOString(), name);
      if (db.prepare("PRAGMA foreign_key_check").all().length)
        throw new Error("Foreign key validation failed.");
      db.exec("COMMIT");
      console.log(`Applied ${name}`);
    } catch (e) {
      db.exec("ROLLBACK");
      db.close();
      throw e;
    }
  }
  db.exec("PRAGMA journal_mode=WAL");
  db.close();
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve("scripts/migrate.mjs")
)
  await migrate();
