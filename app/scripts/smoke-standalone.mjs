// Local-only packaged-runtime check: a fresh temporary database and ephemeral secret.
import {
  readFileSync,
  readdirSync,
  statSync,
  mkdtempSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
const report = JSON.parse(
  readFileSync("test-results/production-size.json", "utf8"),
);
const runtime = resolve(report.runtimeDirectory);
const expected = resolve("test-results");
if (!runtime.startsWith(expected + "\\") && !runtime.startsWith(expected + "/"))
  throw new Error("Expected a local generated test artifact.");
function inspect(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n.startsWith(".env")) throw new Error("Environment file in artifact");
    if (statSync(p).isDirectory()) inspect(p);
  }
}
inspect(runtime);
const temp = mkdtempSync(join(tmpdir(), "convene-runtime-"));
const child = spawn(process.execPath, ["scripts/start-standalone.mjs"], {
  cwd: runtime,
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: "3130",
    AUTH_URL: "http://127.0.0.1:3130",
    AUTH_SECRET: randomBytes(48).toString("base64url"),
    DATABASE_URL: `file:${join(temp, "convene.db")}`,
    CONVENE_COLLEGE_NAME: "Isolated Runtime Test College",
    CONVENE_COLLEGE_CITY: "Hyderabad",
    NETLIFY_DB_URL: "",
    UPLOAD_STORAGE: "",
    SMTP_HOST: "",
  },
});
let log = "";
child.stdout.on("data", (d) => (log += d));
child.stderr.on("data", (d) => (log += d));
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch("http://127.0.0.1:3130/api/health")).ok) {
        ready = true;
        break;
      }
    } catch {}
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready)
    throw new Error(`Packaged runtime failed to become ready: ${log}`);
  const db = new DatabaseSync(join(temp, "convene.db"), { readOnly: true });
  try {
    if (db.prepare("SELECT COUNT(*) AS count FROM colleges WHERE is_demo=0").get().count !== 1)
      throw new Error("Real campus bootstrap failed.");
    if (db.prepare("SELECT COUNT(*) AS count FROM users").get().count !== 0)
      throw new Error("Packaged runtime contains sample users.");
  } finally {
    db.close();
  }
  for (const route of ["/events", "/login", "/signup", "/growth-covers/technology.webp"]) {
    const r = await fetch(`http://127.0.0.1:3130${route}`);
    if (!r.ok) throw new Error(`${route}: ${r.status}`);
  }
  const privateResponse = await fetch(
    "http://127.0.0.1:3130/api/growth/calendar",
  );
  if (privateResponse.status !== 401)
    throw new Error("Private calendar did not require login.");
  let rss = null;
  if (process.platform === "win32")
    rss = Number(
      execFileSync(
        "powershell",
        [
          "-NoProfile",
          "-Command",
          `(Get-CimInstance Win32_Process -Filter 'ParentProcessId=${child.pid}' | ForEach-Object { (Get-Process -Id $_.ProcessId).WorkingSet64 } | Measure-Object -Sum).Sum`,
        ],
        { encoding: "utf8" },
      ).trim(),
    );
  const measurement = {
    passed: true,
    runtimeDirectory: runtime,
    serverWorkingSetBytes: rss,
    scope:
      "One cold local Windows server after health, events, login, cover and private-calendar checks; not a load test or AWS sizing guarantee.",
  };
  writeFileSync(
    "test-results/runtime-smoke.json",
    JSON.stringify(measurement, null, 2),
  );
  console.log(JSON.stringify(measurement, null, 2));
} finally {
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } catch {}
  } else child.kill("SIGTERM");
}
