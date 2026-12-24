import { loadUpload } from "@/lib/upload-storage";
import { currentActor } from "@/lib/session";
import { read } from "@/lib/sqlite";
import { fail } from "@/lib/errors";
import { errorResponse, privateHeaders } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { requireOrganization } from "@/lib/authorization";
export const runtime = "nodejs";
export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  },
) {
  try {
    const { id } = await context.params;
    uuid.parse(id);
    const actor = await currentActor();
    const upload = await read(async (db) => {
      const row = await db.prepare("SELECT * FROM uploads WHERE id=?").get(id);
      fail(row, "Image not found.", 404);
      const publicEvent = await db
        .prepare(
          "SELECT e.id FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE e.poster_url=? AND e.status='published' AND o.is_approved=1 AND COALESCE(s.moderation,'allowed')='allowed' AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?) LIMIT 1",
        )
        .get(`/api/uploads/${id}`, actor?.collegeId || "");
      let staffAccess = false;
      const projectCover = await db.prepare("SELECT p.id FROM growth_projects p LEFT JOIN growth_members m ON m.project_id=p.id AND m.user_id=? WHERE p.cover_url=? AND p.moderation='allowed' AND (m.user_id IS NOT NULL OR (p.published=1 AND (p.visibility='public' OR (p.visibility='campus' AND p.college_id=?)))) LIMIT 1").get(actor?.profileId || "", `/api/uploads/${id}`, actor?.collegeId || "");
      if (actor)
        for (const e of await db
          .prepare("SELECT organization_id FROM events WHERE poster_url=?")
          .all(`/api/uploads/${id}`)) {
          try {
            await requireOrganization(
              db,
              actor,
              String(e.organization_id),
              "events",
            );
            staffAccess = true;
            break;
          } catch {}
        }
      fail(
        row.owner_id === actor?.authId || publicEvent || staffAccess || projectCover,
        "Image not found.",
        404,
      );
      return row;
    });
    fail(upload.filename === `${id}.webp`, "Image not found.", 404);
    const bytes = await loadUpload(String(upload.filename));
    return new Response(bytes, {
      headers: {
        ...privateHeaders,
        "Content-Type": "image/webp",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
