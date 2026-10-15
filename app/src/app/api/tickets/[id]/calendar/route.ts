import { requireActor } from "@/lib/session";
import { ownedTicket } from "@/lib/registrations";
import { errorResponse, privateHeaders } from "@/lib/http";
import { dateValue } from "@/lib/time";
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
    const t = await ownedTicket(
      await requireActor(),
      (await context.params).id,
    );
    const esc = (v: unknown) =>
      String(v || "")
        .replace(/\\/g, "\\\\")
        .replace(/\n/g, "\\n")
        .replace(/,/g, "\\,")
        .replace(/;/g, "\\;")
        .replace(/\r/g, "");
    const date = (v: string) =>
      dateValue(v)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}Z/, "Z");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Convene//Campus Events//EN",
      "BEGIN:VEVENT",
      `UID:${esc(t.id)}@convene`,
      `DTSTAMP:${date(new Date().toISOString())}`,
      `DTSTART:${date(String(t.starts_at))}`,
      `DTEND:${date(String(t.ends_at))}`,
      `SUMMARY:${esc(t.title)}`,
      `LOCATION:${esc(t.venue_name)}`,
      ...(t.registration_status === "cancelled" ||
      t.event_status === "cancelled"
        ? ["STATUS:CANCELLED"]
        : []),
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
    return new Response(ics, {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="convene-event.ics"',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
