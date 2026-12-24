import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const root = resolve(".next/standalone");
if (!existsSync(root))
  throw new Error("Run npm run build to generate standalone output first.");
// A fresh directory avoids deleting or overwriting another artifact.
const output = resolve("test-results", `runtime-${Date.now()}`);
mkdirSync(output, { recursive: true });
const allowed = (path) =>
  !path
    .split(/[\\/]/)
    .some(
      (part) =>
        part.startsWith(".env") ||
        ["data", "test-results", ".git", ".aws"].includes(part),
    );
cpSync(root, output, { recursive: true, dereference: true, filter: allowed });
const runtime = existsSync(join(output, "server.js"))
  ? output
  : join(output, "app");
if (!existsSync(join(runtime, "server.js")))
  throw new Error(
    "Standalone server location was unexpected. Inspect the artifact before packaging.",
  );
cpSync("public", join(runtime, "public"), { recursive: true });
cpSync(".next/static", join(runtime, ".next/static"), { recursive: true });
mkdirSync(join(runtime, "scripts"), { recursive: true });
cpSync("scripts/migrate.mjs", join(runtime, "scripts/migrate.mjs"));
cpSync(
  "scripts/start-standalone.mjs",
  join(runtime, "scripts/start-standalone.mjs"),
);
if (!existsSync(join(runtime, "node_modules/dotenv")))
  cpSync("node_modules/dotenv", join(runtime, "node_modules/dotenv"), {
    recursive: true,
  });
cpSync("prisma/migrations", join(runtime, "prisma/migrations"), {
  recursive: true,
});
mkdirSync(join(output, "references/convene_sqlite_kit"), { recursive: true });
// Production starts with the original schema, never the supplied sample people,
// events, registrations or tickets. The startup migration runner adds extensions.
const cleanDatabase = join(output, "references/convene_sqlite_kit/convene.db");
const baseline = readFileSync(
  "prisma/migrations/00000000000000_existing_schema/migration.sql",
  "utf8",
);
const clean = new DatabaseSync(cleanDatabase);
try {
  clean.exec(baseline);
  for (const table of ["users", "events", "registrations", "tickets"])
    if (clean.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count)
      throw new Error(`Production initialization contains ${table}`);
} finally {
  clean.close();
}
function size(path) {
  const st = statSync(path);
  return st.isDirectory()
    ? readdirSync(path).reduce((sum, n) => sum + size(join(path, n)), 0)
    : st.size;
}
const report = {
  platform: process.platform,
  architecture: process.arch,
  nextStandaloneBytes: size(root),
  productionRuntimeBytes: size(output),
  publicAssetBytes: size("public"),
  originalCoversBytes: size("public/growth-covers"),
  referenceDatabaseBytes: statSync(cleanDatabase).size,
  runtimeDirectory: runtime,
  warning:
    "Build on Linux with the target architecture before an AWS deployment. This Windows artifact is for local validation; nothing was deployed.",
};
writeFileSync(
  "test-results/production-size.json",
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
