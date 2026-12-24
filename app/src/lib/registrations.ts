import { randomBytes } from "node:crypto";
import { transaction, read, id, now, digest, notify, audit } from "./sqlite";
import { getActor, authorizedEvent, type Actor } from "./authorization";
import { fail, AppError } from "./errors";
import { epoch } from "./time";
import { uuid } from "./validation";
export async function registerForEvent(actor: Actor, eventId: string) {
  uuid.parse(eventId);
  try {
    return await transaction(async (db) => {
      const current = await getActor(db, actor.authId, actor.version);
      const e = await db
        .prepare(
          `SELECT e.*,o.college_id,o.is_approved,COALESCE(s.visibility,'public') visibility,COALESCE(s.moderation,'allowed') moderation,s.department,s.min_year FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE e.id=?`,
        )
        .get(eventId);
      fail(
        e &&
          e.status === "published" &&
          e.is_approved === 1 &&
          e.moderation === "allowed",
        "This event is not available for registration.",
        404,
      );
      fail(
        e.visibility === "public" || current.collegeId === e.college_id,
        "This event is limited to students at its college.",
        403,
      );
      const clock = Date.now();
      fail(
        epoch(String(e.registration_opens_at)) <= clock,
        "Registration has not opened yet.",
      );
      fail(
        epoch(String(e.registration_closes_at)) >= clock &&
          epoch(String(e.starts_at)) > clock,
        "Registration has closed.",
      );
      const profile = (await db
        .prepare("SELECT department,study_year FROM users WHERE id=?")
        .get(current.profileId))!;
      fail(
        !e.department || e.department === profile.department,
        "Your department does not meet this event’s eligibility requirement.",
        403,
      );
      fail(
        !e.min_year ||
          (profile.study_year &&
            Number(profile.study_year) >= Number(e.min_year)),
        "Your study year does not meet this event’s eligibility requirement.",
        403,
      );
      const existing = await db
        .prepare(
          "SELECT id,status FROM registrations WHERE event_id=? AND user_id=?",
        )
        .get(eventId, current.profileId);
      fail(
        !existing || existing.status === "cancelled",
        "You are already registered for this event.",
        409,
      );
      const count = Number(
        (await db
          .prepare(
            "SELECT COUNT(*) n FROM registrations WHERE event_id=? AND status='confirmed'",
          )
          .get(eventId))!.n,
      );
      fail(count < Number(e.capacity), "This event is full.", 409);
      const registrationId = existing ? String(existing.id) : id(),
        ticketId = id(),
        credential = randomBytes(32).toString("base64url");
      if (existing) {
        await db
          .prepare(
            "UPDATE registrations SET status='confirmed',registered_at=? WHERE id=?",
          )
          .run(now(), registrationId);
        const old = await db
          .prepare("SELECT id FROM tickets WHERE registration_id=?")
          .get(registrationId);
        if (old) {
          await db
            .prepare(
              "UPDATE tickets SET public_code=?,issued_at=?,revoked_at=NULL WHERE id=?",
            )
            .run(digest(credential), now(), String(old.id));
          await db
            .prepare(
              "INSERT INTO ticket_types(id,event_id) VALUES(?,?) ON CONFLICT(event_id) DO NOTHING",
            )
            .run(id(), eventId);
          const type = (await db
            .prepare("SELECT id FROM ticket_types WHERE event_id=?")
            .get(eventId))!;
          await db
            .prepare(
              "INSERT INTO ticket_credentials(ticket_id,credential,ticket_type_id) VALUES(?,?,?) ON CONFLICT(ticket_id) DO UPDATE SET credential=excluded.credential,ticket_type_id=excluded.ticket_type_id",
            )
            .run(String(old.id), credential, String(type.id));
          await notify(
            db,
            current.profileId,
            "registration",
            "You’re registered",
            `Your place at ${e.title} is confirmed.`,
          );
          await audit(
            db,
            current.profileId,
            "registration.confirmed",
            "registration",
            registrationId,
          );
          return { ticketId: String(old.id), registrationId };
        }
      } else
        await db
          .prepare(
            "INSERT INTO registrations(id,event_id,user_id,status,registered_at) VALUES(?,?,?,'confirmed',?)",
          )
          .run(registrationId, eventId, current.profileId, now());
      await db
        .prepare(
          "INSERT INTO tickets(id,registration_id,public_code,issued_at) VALUES(?,?,?,?)",
        )
        .run(ticketId, registrationId, digest(credential), now());
      await db
        .prepare(
          "INSERT INTO ticket_types(id,event_id) VALUES(?,?) ON CONFLICT(event_id) DO NOTHING",
        )
        .run(id(), eventId);
      const type = (await db
        .prepare("SELECT id FROM ticket_types WHERE event_id=?")
        .get(eventId))!;
      await db
        .prepare(
          "INSERT INTO ticket_credentials(ticket_id,credential,ticket_type_id) VALUES(?,?,?)",
        )
        .run(ticketId, credential, String(type.id));
      await notify(
        db,
        current.profileId,
        "registration",
        "You’re registered",
        `Your place at ${e.title} is confirmed. Your ticket is ready.`,
      );
      await audit(
        db,
        current.profileId,
        "registration.confirmed",
        "registration",
        registrationId,
      );
      return { ticketId, registrationId };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("EVENT_FULL"))
      throw new AppError("This event is full.", 409);
    throw error;
  }
}
export async function cancelRegistration(actor: Actor, registrationId: string) {
  uuid.parse(registrationId);
  return await transaction(async (db) => {
    const current = await getActor(db, actor.authId, actor.version);
    const r = await db
      .prepare(
        "SELECT r.*,e.starts_at,e.title FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.id=? AND r.user_id=?",
      )
      .get(registrationId, current.profileId);
    fail(r, "Registration not found.", 404);
    fail(
      r.status !== "cancelled",
      "This registration is already cancelled.",
      409,
    );
    fail(
      epoch(String(r.starts_at)) > Date.now(),
      "You can only cancel before the event starts.",
    );
    fail(
      !(await db
        .prepare(
          "SELECT a.id FROM attendance a JOIN tickets t ON t.id=a.ticket_id WHERE t.registration_id=?",
        )
        .get(registrationId)),
      "Checked-in registrations cannot be cancelled.",
    );
    await db
      .prepare("UPDATE registrations SET status='cancelled' WHERE id=?")
      .run(registrationId);
    await db
      .prepare("UPDATE tickets SET revoked_at=? WHERE registration_id=?")
      .run(now(), registrationId);
    await notify(
      db,
      current.profileId,
      "cancellation",
      "Registration cancelled",
      `Your registration for ${r.title} has been cancelled.`,
    );
    await audit(
      db,
      current.profileId,
      "registration.cancelled",
      "registration",
      registrationId,
    );
  });
}
export async function ownedTicket(actor: Actor, ticketId: string) {
  uuid.parse(ticketId);
  return await read(async (db) => {
    const current = await getActor(db, actor.authId, actor.version);
    const ticket = await db
      .prepare(
        `SELECT t.id,t.revoked_at,r.id registration_id,r.status registration_status,e.id event_id,e.title,e.status event_status,e.starts_at,e.ends_at,e.description,v.name venue_name,v.location,o.name organization_name,u.display_name,a.checked_in_at,c.credential FROM tickets t JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id JOIN organizations o ON o.id=e.organization_id JOIN users u ON u.id=r.user_id LEFT JOIN venues v ON v.id=e.venue_id LEFT JOIN attendance a ON a.ticket_id=t.id LEFT JOIN ticket_credentials c ON c.ticket_id=t.id WHERE t.id=? AND r.user_id=?`,
      )
      .get(ticketId, current.profileId);
    fail(ticket, "Ticket not found.", 404);
    return ticket;
  });
}
export async function checkIn(
  actor: Actor,
  eventId: string,
  reference: string,
) {
  uuid.parse(eventId);
  let credential = reference.trim();
  if (credential.startsWith("convene:")) credential = credential.slice(8);
  fail(
    /^[A-Za-z0-9_-]{40,100}$/.test(credential),
    "Invalid ticket credential.",
  );
  return await transaction(async (db) => {
    const event = await authorizedEvent(db, actor, eventId, "attendance");
    fail(
      event.status === "published",
      "Only published events can accept attendance.",
    );
    fail(
      epoch(String(event.starts_at)) - 2 * 3600000 <= Date.now() &&
        epoch(String(event.ends_at)) + 2 * 3600000 >= Date.now(),
      "Check-in opens two hours before the event and closes two hours after it.",
    );
    const t = await db
      .prepare(
        "SELECT t.id,t.revoked_at,r.status,r.event_id,r.user_id,u.display_name FROM tickets t JOIN registrations r ON r.id=t.registration_id JOIN users u ON u.id=r.user_id WHERE t.public_code=? OR (t.public_code=? AND NOT EXISTS(SELECT 1 FROM ticket_credentials c WHERE c.ticket_id=t.id))",
      )
      .get(digest(credential), credential);
    fail(t && t.event_id === eventId, "Ticket is invalid for this event.", 404);
    fail(
      t.status === "confirmed" && !t.revoked_at,
      "This ticket has been cancelled.",
      409,
    );
    const existing = await db
      .prepare("SELECT checked_in_at FROM attendance WHERE ticket_id=?")
      .get(String(t.id));
    fail(!existing, `This ticket has already been checked in.`, 409);
    const attendanceId = id();
    await db
      .prepare(
        "INSERT INTO attendance(id,ticket_id,checked_in_at,checked_in_by) VALUES(?,?,?,?)",
      )
      .run(attendanceId, String(t.id), now(), actor.profileId);
    const { attendanceExperience } = await import("./growth");
    await attendanceExperience(
      db,
      event,
      String(t.user_id),
      attendanceId,
      actor.profileId,
    );
    await audit(
      db,
      actor.profileId,
      "attendance.checked_in",
      "ticket",
      String(t.id),
    );
    return { name: String(t.display_name), checkedInAt: now() };
  });
}
