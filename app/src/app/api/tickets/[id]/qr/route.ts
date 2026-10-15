import QRCode from "qrcode";
import { requireActor } from "@/lib/session";
import { ownedTicket } from "@/lib/registrations";
import { fail } from "@/lib/errors";
import { errorResponse, privateHeaders } from "@/lib/http";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  },
) {
  try {
    const ticket = await ownedTicket(
      await requireActor(),
      (await context.params).id,
    );
    fail(
      ticket.credential &&
        !ticket.revoked_at &&
        ticket.registration_status === "confirmed" &&
        ticket.event_status !== "cancelled",
      "This ticket is no longer valid.",
      409,
    );
    const png = await QRCode.toBuffer(`convene:${ticket.credential}`, {
      width: 360,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#531430", light: "#ffffff" },
    });
    return new Response(new Uint8Array(png), {
      headers: {
        ...privateHeaders,
        "Content-Type": "image/png",
        ...(new URL(request.url).searchParams.has("download")
          ? {
              "Content-Disposition":
                'attachment; filename="convene-ticket-qr.png"',
            }
          : {}),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
