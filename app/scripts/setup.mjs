import {
  mkdirSync,
  existsSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { randomBytes } from "node:crypto";
import { migrate, databasePath } from "./migrate.mjs";
mkdirSync(dirname(databasePath), { recursive: true });
if (!existsSync(databasePath)) {
  const source = "../references/convene_sqlite_kit/convene.db";
  if (!existsSync(source))
    throw new Error(
      "Extract the supplied database kit into references/convene_sqlite_kit first.",
    );
  copyFileSync(source, databasePath);
  console.log("Copied preserved reference to active database.");
}
if (!existsSync(".env")) {
  writeFileSync(
    ".env",
    readFileSync(".env.example", "utf8").replace(
      'AUTH_SECRET=""',
      `AUTH_SECRET="${randomBytes(48).toString("base64url")}"`,
    ),
  );
  console.log("Generated local .env with a random authentication secret.");
}
await migrate();
