import { DatabaseSync } from "node:sqlite";
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { migrate } from "./migrate.mjs";

// Generate from a migrated COPY of the unchanged supplied database.
// The user's working SQLite database is never opened or exported.
export async function referenceDatabase() {
  const directory = mkdtempSync(resolve(tmpdir(), "convene-postgres-source-"));
  const file = resolve(directory, "reference.db");
  copyFileSync("../references/convene_sqlite_kit/convene.db", file);
  await migrate(file);
  return new DatabaseSync(file, { readOnly: true });
}
export function postgresSchema(source) {
  const tables = source
    .prepare(
      "SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'_prisma_migrations' ORDER BY rowid",
    )
    .all();
  const indexes = source
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL",
    )
    .all();
  const views = source
    .prepare("SELECT sql FROM sqlite_master WHERE type='view'")
    .all();
  const statements = tables.map(
    (t) =>
      t.sql
        .replace(/\s+COLLATE NOCASE/gi, "")
        .replace(/\b(expires_at|resets_at) INTEGER/g, "$1 BIGINT")
        .replace(
          /DEFAULT CURRENT_TIMESTAMP/g,
          `DEFAULT (to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))`,
        ) + ";",
  );
  statements.push(...indexes.map((i) => i.sql + ";"));
  statements.push(
    ...views.map(
      (v) =>
        v.sql.replace(
          /CREATE VIEW (\w+) AS/i,
          "CREATE VIEW $1 WITH (security_invoker = true) AS",
        ) + ";",
    ),
  );
  statements.push(`
CREATE TABLE convene_write_lock(id INTEGER PRIMARY KEY CHECK(id=1));
INSERT INTO convene_write_lock(id) VALUES(1);
CREATE UNIQUE INDEX auth_users_email_casefold ON auth_users(LOWER(email));
CREATE UNIQUE INDEX users_email_casefold ON users(LOWER(email));

CREATE FUNCTION convene_registration_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='confirmed' THEN
    PERFORM id FROM events WHERE id=NEW.event_id FOR UPDATE;
    IF (SELECT COUNT(*) FROM registrations WHERE event_id=NEW.event_id AND status='confirmed' AND id<>NEW.id)
       >= (SELECT capacity FROM events WHERE id=NEW.event_id) THEN
      RAISE EXCEPTION 'EVENT_FULL';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER registration_capacity BEFORE INSERT OR UPDATE OF status,event_id ON registrations
FOR EACH ROW EXECUTE FUNCTION convene_registration_capacity();

CREATE FUNCTION convene_event_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.capacity < (SELECT COUNT(*) FROM registrations WHERE event_id=NEW.id AND status='confirmed') THEN
    RAISE EXCEPTION 'CAPACITY_BELOW_REGISTRATIONS';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER event_capacity BEFORE UPDATE OF capacity ON events FOR EACH ROW EXECUTE FUNCTION convene_event_capacity();

CREATE FUNCTION convene_attendance_valid() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM tickets t JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id
      WHERE t.id=NEW.ticket_id AND t.revoked_at IS NULL AND r.status='confirmed' AND e.status='published') THEN
    RAISE EXCEPTION 'INVALID_TICKET';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attendance_valid BEFORE INSERT ON attendance FOR EACH ROW EXECUTE FUNCTION convene_attendance_valid();

CREATE FUNCTION convene_auth_real_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.profile_id AND is_demo=0) THEN
    RAISE EXCEPTION 'DEMO_PROFILE_CANNOT_AUTHENTICATE';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER auth_real_profile BEFORE INSERT OR UPDATE OF profile_id ON auth_users
FOR EACH ROW EXECUTE FUNCTION convene_auth_real_profile();
`);
  // No browser clients use the database directly. Keep all application tables
  // private to the server's PostgreSQL connection, including password hashes.
  for (const t of [...tables, { name: "convene_write_lock" }])
    statements.push(`ALTER TABLE "${t.name}" ENABLE ROW LEVEL SECURITY;`);
  return { tables: tables.map((t) => t.name), sql: statements.join("\n") };
}
export async function seedReference(source, connection, tables) {
  let rowsImported = 0;
  // Triggers are added after seed import because the original fixture includes
  // historical attendance. New writes must obey the stricter application guards.
  for (const table of tables) {
    const rows = source.prepare(`SELECT * FROM "${table}"`).all();
    if (!rows.length) continue;
    const columns = Object.keys(rows[0]);
    for (let offset = 0; offset < rows.length; offset += 100) {
      const chunk = rows.slice(offset, offset + 100),
        args = [];
      const placeholders = chunk.map(
        (row) =>
          `(${columns
            .map((column) => {
              args.push(row[column]);
              return `$${args.length}`;
            })
            .join(",")})`,
      );
      await connection.query(
        `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(",")}) VALUES ${placeholders.join(",")}`,
        args,
      );
      rowsImported += chunk.length;
    }
  }
  return rowsImported;
}
