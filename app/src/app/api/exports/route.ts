import { requireActor } from "@/lib/session";
import { eventParticipants, analytics } from "@/lib/queries";
import { csvCell, errorResponse, privateHeaders } from "@/lib/http";
import { uuid } from "@/lib/validation";
import { read, audit, transaction } from "@/lib/sqlite";
import { requireOrganization } from "@/lib/authorization";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const actor = await requireActor(),
      params = new URL(request.url).searchParams;
    const org = params.get("org");
    let lines: string[][], filename: string;
    if (params.get("kind") === "analytics" && org) {
      uuid.parse(org);
      const a = await analytics(actor, org);
      lines = [
        ["Metric", "Value"],
        ["Events", String(a.events)],
        ["Published events", String(a.published)],
        ["Confirmed registrations", String(a.registered)],
        ["Attendance", String(a.attended)],
        ["Completed-event attendance rate", a.attendanceRate.toFixed(1)],
        ["Capacity utilization", a.capacityRate.toFixed(1)],
      ];
      filename = "convene-analytics.csv";
      await transaction(async (db) => {
        await requireOrganization(db, actor, org, "analytics");
        await audit(
          db,
          actor.profileId,
          "analytics.exported",
          "organization",
          org,
        );
      });
    } else {
      const eventId = uuid.parse(params.get("event"));
      const result = await eventParticipants(
        actor,
        eventId,
        params.get("q") || "",
        params.get("status") || "",
        1,
        100000,
      );
      lines = [
        [
          "Name",
          "Email",
          "Registration status",
          "Registered at",
          "Checked in at",
        ],
        ...result.rows.map((r) => [
          r.display_name || "",
          r.email || "",
          r.status,
          r.registered_at,
          r.checked_in_at || "",
        ]),
      ];
      filename = "convene-participants.csv";
      await transaction(async (db) => {
        const event = (await db
          .prepare("SELECT organization_id FROM events WHERE id=?")
          .get(eventId))!;
        await requireOrganization(
          db,
          actor,
          String(event.organization_id),
          "registrations",
        );
        await audit(
          db,
          actor.profileId,
          "participants.exported",
          "event",
          eventId,
        );
      });
    }
    return new Response(
      "\uFEFF" + lines.map((row) => row.map(csvCell).join(",")).join("\r\n"),
      {
        headers: {
          ...privateHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
