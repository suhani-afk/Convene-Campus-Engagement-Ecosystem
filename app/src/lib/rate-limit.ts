import { read } from "./sqlite";
import { AppError } from "./errors";
export async function rateLimit(key: string, max = 10, windowMs = 900000) {
  const allowed = await read(async (db) => {
    const time = Date.now();
    await db.prepare("DELETE FROM rate_limits WHERE resets_at<?").run(time);
    const row = await db
      .prepare(
        `INSERT INTO rate_limits(key,hits,resets_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.resets_at<=? THEN 1 ELSE rate_limits.hits+1 END, resets_at=CASE WHEN rate_limits.resets_at<=? THEN excluded.resets_at ELSE rate_limits.resets_at END RETURNING hits`,
      )
      .get(key, time + windowMs, time, time);
    return Number(row?.hits) <= max;
  });
  if (!allowed)
    throw new AppError("Too many attempts. Please try again later.", 429);
}
