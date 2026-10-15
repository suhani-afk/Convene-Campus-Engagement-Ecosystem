import { existsSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { spawn } from "node:child_process";
import { migrate, databasePath } from "./migrate.mjs";
if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
  throw new Error(
    "Set a strong persistent AUTH_SECRET before starting production.",
  );
if (!process.env.AUTH_URL)
  throw new Error("Set AUTH_URL to the public HTTPS origin.");
mkdirSync(dirname(databasePath), { recursive: true });
if (!existsSync(databasePath))
  copyFileSync("../references/convene_sqlite_kit/convene.db", databasePath);
await migrate();
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"],
  { stdio: "inherit", env: process.env },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code || 0));
