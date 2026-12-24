import { statfs } from "node:fs/promises";
import { dirname } from "node:path";
import { fail } from "./errors";
import { databasePath, isPostgres, type DatabaseConnection } from "./sqlite";
const bytes = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
};
export const uploadLimits = () => ({
  file: bytes("UPLOAD_MAX_BYTES", 120 * 1024),
  user: bytes("UPLOAD_USER_BYTES", 10 * 1024 * 1024),
  total: bytes("UPLOAD_TOTAL_BYTES", 100 * 1024 * 1024),
  headroom: bytes("UPLOAD_DISK_HEADROOM_BYTES", 256 * 1024 * 1024),
});
// Run inside the same write transaction as upload metadata creation.
export async function assertUploadQuota(
  db: DatabaseConnection,
  authId: string,
  size: number,
) {
  const limits = uploadLimits();
  fail(
    size > 0 && size <= limits.file,
    "The optimized image exceeds the file-size limit.",
    413,
  );
  const usage = await db
    .prepare(
      "SELECT COALESCE(SUM(size),0) total,COALESCE(SUM(CASE WHEN owner_id=? THEN size ELSE 0 END),0) personal FROM uploads",
    )
    .get(authId);
  fail(
    Number(usage!.personal) + size <= limits.user,
    "Your image storage allowance is full.",
    413,
  );
  fail(
    Number(usage!.total) + size <= limits.total,
    "Application image storage is full.",
    507,
  );
  if (!isPostgres()) {
    const disk = await statfs(dirname(databasePath()));
    fail(
      Number(disk.bavail) * Number(disk.bsize) - size >= limits.headroom,
      "Storage is low. Please retry after the operator has freed space.",
      507,
    );
  }
}
