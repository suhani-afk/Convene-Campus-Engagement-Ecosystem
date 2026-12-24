import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor } from "@/lib/session";
import {
  assertSameOrigin,
  limitedBody,
  errorResponse,
  privateHeaders,
} from "@/lib/http";
import {
  registerAccount,
  requestAccountToken,
  consumeAccountToken,
} from "@/lib/accounts";
import {
  registerForEvent,
  cancelRegistration,
  checkIn,
} from "@/lib/registrations";
import { saveEvent, transitionEvent } from "@/lib/events";
import {
  updateProfile,
  updatePreferences,
  markNotificationsRead,
  manageTeam,
  requestOrganization,
  administer,
  recordEventView,
} from "@/lib/management";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { growthMutation } from "@/lib/growth";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  context: {
    params: Promise<{
      action: string;
    }>;
  },
) {
  try {
    assertSameOrigin(request);
    const { action } = await context.params;
    let data: unknown;
    try {
      data = JSON.parse((await limitedBody(request)).toString("utf8"));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("Invalid JSON request.");
    }
    let redirect: string | undefined,
      message = "Changes saved.";
    if (action === "signup") {
      await registerAccount(data);
      message = "Your account is ready. Sign in to continue.";
      redirect = "/login?registered=1";
    } else if (
      action === "request-reset" ||
      action === "request-verification"
    ) {
      const { email } = z.object({ email: z.email().max(254) }).parse(data);
      await requestAccountToken(
        email,
        action === "request-reset" ? "reset" : "verify",
      );
      message =
        "If this account is eligible, an email will be sent with the next steps.";
    } else if (action === "reset-password" || action === "verify-email") {
      const v = z
        .object({
          token: z.string().max(100),
          password: z.string().min(12).max(128).optional(),
        })
        .parse(data);
      await consumeAccountToken(
        v.token,
        action === "reset-password" ? "reset" : "verify",
        v.password,
      );
      redirect = "/login";
      message =
        action === "reset-password"
          ? "Password updated. Please sign in."
          : "Email verified. Please sign in.";
    } else {
      const actor = await requireActor();
      await rateLimit(`action:${actor.authId}`, 120, 60000);
      if (action.startsWith("growth-")) {
        const result = await growthMutation(actor, action.slice(7), data);
        redirect = result.redirect;
      } else if (action === "register-event") {
        const v = z.object({ eventId: z.string().uuid() }).parse(data);
        const result = await registerForEvent(actor, v.eventId);
        redirect = `/tickets/${result.ticketId}`;
        message = "You’re registered. Your ticket is ready.";
      } else if (action === "cancel-registration") {
        const v = z.object({ registrationId: z.string().uuid() }).parse(data);
        await cancelRegistration(actor, v.registrationId);
        message = "Registration cancelled.";
      } else if (action === "save-event") {
        const v = z
          .object({ event: z.unknown(), eventId: z.string().uuid().optional() })
          .parse(data);
        const key = await saveEvent(actor, v.event, v.eventId);
        redirect = `/organizer/events/${key}/edit`;
        message = "Event saved.";
      } else if (action === "transition-event") {
        const v = z
          .object({
            eventId: z.string().uuid(),
            status: z.enum(["draft", "published", "cancelled", "completed"]),
          })
          .parse(data);
        await transitionEvent(actor, v.eventId, v.status);
        message = `Event ${v.status === "draft" ? "unpublished" : v.status}.`;
      } else if (action === "check-in") {
        const v = z
          .object({
            eventId: z.string().uuid(),
            credential: z.string().max(500),
          })
          .parse(data);
        const result = await checkIn(actor, v.eventId, v.credential);
        message = `${result.name} is checked in.`;
      } else if (action === "profile") await updateProfile(actor, data);
      else if (action === "view-event") {
        const v = z.object({ eventId: z.string().uuid() }).parse(data);
        await recordEventView(actor, v.eventId);
      } else if (action === "preferences") await updatePreferences(actor, data);
      else if (action === "read-notifications") {
        const v = z
          .object({ notificationId: z.string().uuid().optional() })
          .parse(data);
        await markNotificationsRead(actor, v.notificationId);
        message = "Notifications marked as read.";
      } else if (action === "team") {
        await manageTeam(actor, data);
        message = "Team access updated.";
      } else if (action === "request-organization") {
        await requestOrganization(actor, data);
        redirect = "/organizer";
        message =
          "Your organization request is awaiting administrator approval.";
      } else if (action === "admin") {
        await administer(actor, data);
        message = "Administrative change saved and audited.";
      } else throw new AppError("Action not found.", 404);
    }
    revalidatePath("/", "layout");
    return NextResponse.json(
      { ok: true, message, redirect },
      { headers: privateHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
