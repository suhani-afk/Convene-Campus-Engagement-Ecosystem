import "dotenv/config";
import { Pool } from "pg";
import { createHash } from "node:crypto";
import {
  referenceDatabase,
  postgresSchema,
  seedReference,
} from "./postgres-schema.mjs";

if (!/^postgres(?:ql)?:/.test(process.env.DATABASE_URL || ""))
  throw new Error(
    "Set the target PostgreSQL DATABASE_URL before initialization.",
  );
const source = await referenceDatabase();
const { sql, tables } = postgresSchema(source);
const checksum = createHash("sha256").update(sql).digest("hex");
const url = new URL(process.env.DATABASE_URL);
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
  url.searchParams.delete(key);
const pool = new Pool({
  connectionString: url.toString(),
  max: 1,
  ssl: {
    rejectUnauthorized: true,
    ...(process.env.DATABASE_SSL_CA ? { ca: process.env.DATABASE_SSL_CA } : {}),
  },
});
const db = await pool.connect();
try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(672354311)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS convene_schema_versions(version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  );
  const current = await db.query(
    "SELECT checksum FROM convene_schema_versions WHERE version='20261015_netlify'",
  );
  if (current.rows.length) {
    if (current.rows[0].checksum !== checksum)
      throw new Error(
        "Applied PostgreSQL migration changed. Add a new migration instead.",
      );
    console.log(
      "PostgreSQL initialization is already current. No data changed.",
    );
  } else {
    const existing = await db.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=ANY($1::text[])",
      [tables],
    );
    if (existing.rows.length)
      throw new Error(
        "Target already contains application tables. Initialization requires an empty dedicated project; no existing tables were changed.",
      );
    const [ddl, guards] = sql.split(
      "CREATE FUNCTION convene_registration_capacity()",
    );
    await db.query(ddl);
    const count = await seedReference(source, db, tables);
    await db.query("CREATE FUNCTION convene_registration_capacity()" + guards);
    await db.query(
      "ALTER TABLE convene_schema_versions ENABLE ROW LEVEL SECURITY",
    );
    await db.query(
      "INSERT INTO convene_schema_versions(version,checksum) VALUES('20261015_netlify',$1)",
      [checksum],
    );
    console.log(
      `Imported ${count} supplied demo rows. No local accounts or secrets were exported.`,
    );
  }
  await db.query("COMMIT");
} catch (error) {
  await db.query("ROLLBACK");
  // Avoid printing connection details or credentials in failed deployment logs.
  console.error(
    "PostgreSQL initialization failed:",
    error.code || "UNKNOWN",
    error.message?.replace(
        /postgres(?:ql)?:\/\/\S+/g,
        "[redacted connection]",
      ),
  );
  process.exitCode = 1;
} finally {
  source.close();
  db.release();
  await pool.end();
}
