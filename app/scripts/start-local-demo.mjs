import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { demoPaths } from "./local-demo-guard.mjs";
const p = demoPaths();
if (
  !existsSync(p.marker) ||
  !existsSync(p.database) ||
  JSON.parse(readFileSync(p.marker, "utf8")).kind !==
    "convene-isolated-local-demo"
)
  throw Error("Run npm run demo:local:setup first.");
const secret = join(p.directory, "auth-secret");
if (!existsSync(secret))
  writeFileSync(secret, randomBytes(48).toString("base64url"), { mode: 0o600 });
const env = {
  ...process.env,
  CONVENE_LOCAL_DEMO: "1",
  CONVENE_DIST_DIR: ".next-local-demo",
  DATABASE_URL: `file:${p.database}`,
  AUTH_URL: "http://127.0.0.1:3001",
  AUTH_SECRET: readFileSync(secret, "utf8"),
  NETLIFY_DB_URL: "",
  SMTP_HOST: "",
  AUTH_GOOGLE_ID: "",
  AUTH_GOOGLE_SECRET: "",
  UPLOAD_STORAGE: "",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
};
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3001",
  ],
  { stdio: "inherit", env },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code || 0));
