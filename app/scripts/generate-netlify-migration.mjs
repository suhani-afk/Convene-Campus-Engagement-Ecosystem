import { mkdir, writeFile } from "node:fs/promises";
import {
  referenceDatabase,
  postgresSchema,
  seedReference,
} from "./postgres-schema.mjs";

// Run only when creating a new baseline. Applied migrations must not be rewritten.
const source = await referenceDatabase();
try {
  const { sql, tables } = postgresSchema(source);
  const marker = "CREATE FUNCTION convene_registration_capacity()";
  const [ddl, guards] = sql.split(marker);
  const statements = [
    "-- Baseline from the supplied demo database; no local accounts or secrets.",
    ddl,
  ];
  const literal = (value) => {
    if (value === null) return "NULL";
    if (typeof value === "number" && Number.isFinite(value))
      return String(value);
    if (typeof value === "string" && !value.includes("\0"))
      return "'" + value.replaceAll("'", "''") + "'";
    throw new Error("Unsupported reference value");
  };
  const count = await seedReference(
    source,
    {
      query(sql, args) {
        statements.push(
          sql.replace(/\$(\d+)/g, (_, index) =>
            literal(args[Number(index) - 1]),
          ) + ";",
        );
      },
    },
    tables,
  );
  statements.push(marker + guards);
  const directory = "netlify/database/migrations";
  await mkdir(directory, { recursive: true });
  await writeFile(
    `${directory}/20261015000100_convene_baseline.sql`,
    statements.join("\n"),
  );
  console.log(`Generated Netlify baseline with ${count} supplied demo rows.`);
} finally {
  source.close();
}
