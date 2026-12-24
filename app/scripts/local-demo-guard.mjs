import { resolve, join, relative } from "node:path";
import { existsSync, lstatSync, realpathSync, statSync } from "node:fs";
export function demoPaths(root = process.cwd(), environment = process.env) {
  if (
    environment.NODE_ENV === "production" ||
    environment.NETLIFY_DB_URL ||
    /^postgres/i.test(environment.DATABASE_URL || "")
  )
    throw Error("Local demo refuses production and hosted databases.");
  const app = realpathSync(root),
    directory = resolve(app, "data/local-demo"),
    database = join(directory, "convene.db");
  for (const part of [join(app, "data"), directory, database])
    if (
      existsSync(part) &&
      (lstatSync(part).isSymbolicLink() ||
        relative(app, realpathSync(part)).startsWith(".."))
    )
      throw Error("Demo paths cannot use symlinks or leave this application.");
  if (database === resolve(app, "data/convene.db"))
    throw Error("Active database cannot be a demo target.");
  if (existsSync(database) && statSync(database).nlink > 1)
    throw Error("Demo database cannot be a hard link.");
  return {
    app,
    directory,
    database,
    credentials: join(directory, "credentials.json"),
    marker: join(directory, "environment.json"),
  };
}
