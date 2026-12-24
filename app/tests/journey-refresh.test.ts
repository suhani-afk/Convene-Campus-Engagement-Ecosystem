import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { demoPaths } from "../scripts/local-demo-guard.mjs";
import { stepEvidence } from "../src/lib/journey-evidence";
test("isolated demo refuses hosted and production targets", () => {
  assert.throws(() => demoPaths(process.cwd(), { NODE_ENV: "production" }));
  assert.throws(() =>
    demoPaths(process.cwd(), { NODE_ENV:"development", DATABASE_URL: "postgresql://localhost/db" }),
  );
  assert.throws(() =>
    demoPaths(process.cwd(), { NODE_ENV:"development", NETLIFY_DB_URL: "postgresql://host/db" }),
  );
  const p = demoPaths(process.cwd(), {NODE_ENV:"development"});
  assert.notEqual(p.database, join(process.cwd(), "data/convene.db"));
  assert(p.credentials.startsWith(p.directory));
});
test("isolated demo rejects directory junctions", () => {
  const root = mkdtempSync(join(tmpdir(), "convene-guard-")),
    outside = mkdtempSync(join(tmpdir(), "convene-outside-"));
  mkdirSync(join(root, "data"));
  symlinkSync(
    outside,
    join(root, "data/local-demo"),
    process.platform === "win32" ? "junction" : "dir",
  );
  assert.throws(() => demoPaths(root, {NODE_ENV:"development"}));
});
test("roadmap requires confirmed relevant evidence instead of unrelated counts", () => {
  const entries = [
    {
      title: "First Workshop",
      format: "Workshop",
      verification: "self_reported",
    },
    {
      title: "Student sports practice",
      format: "Training",
      verification: "attendance",
    },
    {
      title: "Design workshop",
      format: "Workshop",
      verification: "attendance",
    },
  ];
  assert.equal(stepEvidence(entries, "build", 0).length, 1);
  assert.equal(stepEvidence(entries, "build", 3).length, 0);
  assert.equal(
    stepEvidence(
      [{ title: "Campus showcase", verification: "verified" }],
      "build",
      3,
    ).length,
    1,
  );
});
