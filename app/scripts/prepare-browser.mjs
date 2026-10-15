import { mkdirSync, copyFileSync, existsSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { migrate } from "./migrate.mjs";
const dir = resolve("test-results");
mkdirSync(dir, { recursive: true });
const path = resolve(dir, "browser-qa.db");
if (process.env.DATABASE_URL !== `file:${path}`)
  throw new Error(
    "Browser setup requires the explicitly isolated test database.",
  );
for (const suffix of ["-wal", "-shm"])
  if (existsSync(path + suffix)) unlinkSync(path + suffix);
copyFileSync("../references/convene_sqlite_kit/convene.db", path);
await migrate(path);
