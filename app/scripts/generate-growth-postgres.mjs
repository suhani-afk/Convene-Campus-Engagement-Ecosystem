import { readFileSync, writeFileSync } from "node:fs";
const source = readFileSync("prisma/migrations/20261023000100_experience_platform/migration.sql", "utf8");
const names = [...source.matchAll(/CREATE TABLE (growth_\w+)/g)].map(m => m[1]);
writeFileSync("netlify/database/migrations/20261023000100_experience_platform.sql", "-- Additive migration, prepared locally. No cloud commands are run.\n" + source + "\n" + names.map(n => `ALTER TABLE ${n} ENABLE ROW LEVEL SECURITY;`).join("\n") + "\n");
console.log(`Prepared PostgreSQL extension for ${names.length} tables; nothing deployed.`);
