import { requireActor } from "@/lib/session";
import {
  assertSameOrigin,
  limitedBody,
  errorResponse,
  privateHeaders,
} from "@/lib/http";
import { growthMutation } from "@/lib/growth";
import {
  recommendations,
  calendarData,
  calendarIcs,
} from "@/lib/recommendations";
import { rateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    const actor = await requireActor(),
      { action } = await context.params;
    if (action === "recommendations")
      return Response.json(await recommendations(actor), {
        headers: privateHeaders,
      });
    if (action === "calendar")
      return Response.json(await calendarData(actor), {
        headers: privateHeaders,
      });
    if (action === "calendar.ics")
      return new Response(calendarIcs(await calendarData(actor)), {
        headers: {
          ...privateHeaders,
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'attachment; filename="convene-calendar.ics"',
        },
      });
    return Response.json({ message: "Not found" }, { status: 404 });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireActor();
    await rateLimit(`growth:${actor.authId}`, 100, 60000);
    const { action } = await context.params;
    let input: unknown;
    try {
      input = JSON.parse((await limitedBody(request)).toString("utf8"));
    } catch (error) {
      if (error instanceof SyntaxError)
        throw new AppError("Provide valid JSON.", 400);
      throw error;
    }
    return Response.json(
      {
        ok: true,
        ...(await growthMutation(actor, action, input)),
      },
      { headers: privateHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
