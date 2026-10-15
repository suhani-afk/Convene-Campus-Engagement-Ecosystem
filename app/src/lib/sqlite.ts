import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { Pool, types } from "pg";
import { postgresSql } from "./postgres-sql";
const connectionUrl = () => process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;
export const isPostgres = () =>
  /^postgres(?:ql)?:/.test(connectionUrl() || "");
export const databasePath = () =>
  resolve(
    (process.env.DATABASE_URL || "file:./data/convene.db").replace(
      /^file:/,
      "",
    ),
  );
type Row = Record<string, any>;
export interface DatabaseConnection {
  dialect: "sqlite" | "postgres";
  prepare(sql: string): {
    get(...args: any[]): Promise<Row | undefined>;
    all(...args: any[]): Promise<Row[]>;
    run(...args: any[]): Promise<{
      changes: number;
    }>;
  };
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}
types.setTypeParser(20, Number);
let pool: Pool | undefined;
let localQueue = Promise.resolve();
let testFactory: (() => Promise<DatabaseConnection>) | undefined;
export function setTestDatabaseFactory(factory: typeof testFactory) {
  if (process.env.NODE_ENV === "production")
    throw new Error("Test database injection is disabled in production.");
  testFactory = factory;
}
export async function closeDatabasePool() {
  await pool?.end();
  pool = undefined;
}
export async function openDatabase(): Promise<DatabaseConnection> {
  if (testFactory) return testFactory();
  if (isPostgres()) {
    if (!pool) {
      const url = new URL(connectionUrl()!);
      // Keep certificate validation enabled, even if a copied URL has sslmode=require.
      for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
        url.searchParams.delete(key);
      pool = new Pool({
        connectionString: url.toString(),
        max: 2,
        ssl: {
          rejectUnauthorized: true,
          ...(process.env.DATABASE_SSL_CA
            ? { ca: process.env.DATABASE_SSL_CA }
            : {}),
        },
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 10000,
        allowExitOnIdle: true,
      });
    }
    const client = await pool.connect();
    return {
      dialect: "postgres",
      prepare(sql) {
        const query = (...args: any[]) => client.query(postgresSql(sql), args);
        return {
          get: async (...args) => (await query(...args)).rows[0],
          all: async (...args) => (await query(...args)).rows,
          run: async (...args) => ({
            changes: (await query(...args)).rowCount || 0,
          }),
        };
      },
      exec: async (sql) => {
        await client.query(sql);
      },
      close: async () => {
        client.release();
      },
    };
  }
  if (process.env.NETLIFY === "true" || process.env.AWS_LAMBDA_FUNCTION_NAME)
    throw new Error("Netlify requires a persistent PostgreSQL DATABASE_URL.");
  // Async service operations yield between statements. Serialize this process's
  // SQLite connections so a synchronous busy wait cannot stall its own writer.
  const previous = localQueue;
  let release!: () => void;
  localQueue = new Promise<void>((done) => {
    release = done;
  });
  await previous;
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(databasePath());
    db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  } catch (error) {
    release();
    throw error;
  }
  return {
    dialect: "sqlite",
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        get: async (...args) => statement.get(...args),
        all: async (...args) => statement.all(...args),
        run: async (...args) => ({
          changes: Number(statement.run(...args).changes),
        }),
      };
    },
    exec: async (sql) => {
      db.exec(sql);
    },
    close: async () => {
      try {
        db.close();
      } finally {
        release();
      }
    },
  };
}
export async function read<T>(
  fn: (db: DatabaseConnection) => T | Promise<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return structuredClone(await fn(db));
  } finally {
    await db.close();
  }
}
export async function transaction<T>(
  fn: (db: DatabaseConnection) => T | Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const db = await openDatabase();
    try {
      await db.exec(db.dialect === "postgres" ? "BEGIN" : "BEGIN IMMEDIATE");
      // All application writes share this transaction lock across serverless instances.
      if (db.dialect === "postgres")
        await db.exec(
          "SELECT id FROM convene_write_lock WHERE id=1 FOR UPDATE",
        );
      const result = await fn(db);
      await db.exec("COMMIT");
      return result;
    } catch (error) {
      try {
        await db.exec("ROLLBACK");
      } catch {}
      const message = error instanceof Error ? error.message : "";
      if (/locked|busy|deadlock|serialization/i.test(message) && attempt < 3)
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
      else throw error;
    } finally {
      await db.close();
    }
  }
  throw new Error("Database is busy. Please retry.");
}
export const id = () => randomUUID();
export const now = () => new Date().toISOString();
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function audit(
  db: DatabaseConnection,
  actor: string,
  action: string,
  entityType: string,
  entityId: string,
  details?: unknown,
) {
  await db
    .prepare(
      "INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,created_at,details) VALUES(?,?,?,?,?,?,?)",
    )
    .run(
      id(),
      actor,
      action,
      entityType,
      entityId,
      now(),
      details ? JSON.stringify(details) : null,
    );
}
export async function notify(
  db: DatabaseConnection,
  userId: string,
  kind: string,
  title: string,
  body: string,
) {
  const pref = await db
    .prepare("SELECT in_app FROM notification_preferences WHERE user_id=?")
    .get(userId);
  if (pref?.in_app === 0) return;
  await db
    .prepare(
      "INSERT INTO notifications(id,user_id,kind,title,body,is_read,created_at) VALUES(?,?,?,?,?,0,?)",
    )
    .run(id(), userId, kind, title, body, now());
}
