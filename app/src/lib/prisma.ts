import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { databasePath } from "./sqlite";
const globalDb = globalThis as unknown as {
  prisma?: PrismaClient;
};
class EnforcedSqliteAdapter extends PrismaBetterSqlite3 {
  async connect() {
    const connection = await super.connect();
    await connection.executeRaw({
      sql: "PRAGMA foreign_keys=ON",
      args: [],
      argTypes: [],
    });
    await connection.executeRaw({
      sql: "PRAGMA busy_timeout=5000",
      args: [],
      argTypes: [],
    });
    return connection;
  }
}
export const prisma =
  globalDb.prisma ??
  new PrismaClient({
    adapter: new EnforcedSqliteAdapter({
      url: `file:${databasePath()}`,
      timeout: 5000,
    }),
  });
if (process.env.NODE_ENV !== "production") globalDb.prisma = prisma;
