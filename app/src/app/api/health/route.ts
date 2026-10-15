import { openDatabase, type DatabaseConnection } from "@/lib/sqlite";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  let db: DatabaseConnection | undefined;
  try {
    db = await openDatabase();
    // Verify the migrated application schema without returning account data.
    await db.prepare("SELECT 1 FROM auth_accounts LIMIT 1").get();
    await db.prepare("SELECT 1 FROM events LIMIT 1").get();
    return Response.json(
      { status: "ok" },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return Response.json(
      { status: "unavailable" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } finally {
    await db?.close();
  }
}
