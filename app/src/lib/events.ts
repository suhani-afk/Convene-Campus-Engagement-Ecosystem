import { transaction, id, now, audit, notify } from "./sqlite";
import {
  authorizedEvent,
  requireOrganization,
  getActor,
  ownsUpload,
  type Actor,
} from "./authorization";
import { eventSchema, uuid } from "./validation";
import { epoch } from "./time";
import { fail } from "./errors";
import { categoryId } from "./categories";
export async function saveEvent(
  actor: Actor,
  input: unknown,
  eventId?: string,
) {
  const v = eventSchema.parse(input);
  if (eventId) uuid.parse(eventId);
  return await transaction(async (db) => {
    const current = await getActor(db, actor.authId, actor.version);
    await requireOrganization(db, current, v.organizationId, "events");
    const old = eventId
      ? await authorizedEvent(db, current, eventId, "events")
      : null;
    fail(
      !old || old.organization_id === v.organizationId,
      "An event cannot be moved to another organization.",
      403,
    );
    fail(
      !old || ["draft", "published"].includes(String(old.status)),
      "Completed or cancelled events cannot be edited.",
    );
    fail(
      !old ||
        old.status !== "published" ||
        epoch(String(old.starts_at)) > Date.now(),
      "An event that has already started cannot be edited.",
    );
    const org = (await db
      .prepare("SELECT college_id,is_approved FROM organizations WHERE id=?")
      .get(v.organizationId))!;
    fail(
      org.is_approved === 1 || v.status === "draft",
      "The organization must be approved before publishing.",
    );
    const venue = await db
      .prepare("SELECT college_id FROM venues WHERE id=?")
      .get(v.venueId);
    fail(
      venue?.college_id === org.college_id,
      "Choose a venue at your organization’s college.",
    );
    if (v.status === "published") {
      fail(
        epoch(v.startsAt) > Date.now(),
        "Published events must start in the future.",
      );
      const settings = old
        ? await db
            .prepare("SELECT moderation FROM event_settings WHERE event_id=?")
            .get(String(old.id))
        : null;
      fail(
        settings?.moderation !== "blocked",
        "This event has been blocked by an administrator.",
        403,
      );
    }
    if (v.posterUrl !== old?.poster_url)
      await ownsUpload(db, current, v.posterUrl);
    const key = eventId || id();
    const values = [
      v.venueId,
      v.title,
      v.description,
      v.category,
      v.status,
      new Date(epoch(v.startsAt)).toISOString(),
      new Date(epoch(v.endsAt)).toISOString(),
      new Date(epoch(v.registrationOpensAt)).toISOString(),
      new Date(epoch(v.registrationClosesAt)).toISOString(),
      v.capacity,
      v.posterUrl || null,
      now(),
    ];
    if (old)
      await db
        .prepare(
          "UPDATE events SET venue_id=?,title=?,description=?,category=?,status=?,starts_at=?,ends_at=?,registration_opens_at=?,registration_closes_at=?,capacity=?,poster_url=?,updated_at=? WHERE id=?",
        )
        .run(...values, key);
    else
      await db
        .prepare(
          "INSERT INTO events(venue_id,title,description,category,status,starts_at,ends_at,registration_opens_at,registration_closes_at,capacity,poster_url,updated_at,id,organization_id,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .run(...values, key, v.organizationId, current.profileId, now());
    await db
      .prepare(
        "INSERT INTO event_settings(event_id,visibility,requirements,department,min_year) VALUES(?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET visibility=excluded.visibility,requirements=excluded.requirements,department=excluded.department,min_year=excluded.min_year",
      )
      .run(
        key,
        v.visibility,
        v.requirements,
        v.department || null,
        v.minYear ? Number(v.minYear) : null,
      );
    if (old)
      for (const r of await db
        .prepare(
          "SELECT user_id FROM registrations WHERE event_id=? AND status='confirmed'",
        )
        .all(key))
        await notify(
          db,
          String(r.user_id),
          "event_update",
          "Event updated",
          `${v.title} has updated details. Review the latest schedule before attending.`,
        );
    await audit(
      db,
      current.profileId,
      old ? "event.updated" : "event.created",
      "event",
      key,
      { status: v.status },
    );
    await db
      .prepare(
        "INSERT INTO growth_event_meta(event_id,category_id,format,skills,cost,minutes) VALUES(?,?,?,?,?,?) ON CONFLICT(event_id) DO UPDATE SET category_id=excluded.category_id,format=excluded.format,skills=excluded.skills,cost=excluded.cost,minutes=excluded.minutes",
      )
      .run(
        key,
        categoryId(v.category),
        v.format,
        JSON.stringify(
          v.skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20),
        ),
        v.cost,
        v.minutes,
      );
    return key;
  });
}
export async function transitionEvent(
  actor: Actor,
  eventId: string,
  status: "draft" | "published" | "cancelled" | "completed",
) {
  uuid.parse(eventId);
  return await transaction(async (db) => {
    const e = await authorizedEvent(db, actor, eventId, "events");
    const allowed: Record<string, string[]> = {
      draft: ["published", "cancelled"],
      published: ["draft", "cancelled", "completed"],
      cancelled: [],
      completed: [],
    };
    fail(
      allowed[String(e.status)]?.includes(status),
      "This event state transition is not allowed.",
    );
    if (status === "published") {
      const org = await db
        .prepare("SELECT is_approved FROM organizations WHERE id=?")
        .get(String(e.organization_id));
      const settings = await db
        .prepare("SELECT moderation FROM event_settings WHERE event_id=?")
        .get(eventId);
      fail(
        org?.is_approved === 1 && settings?.moderation !== "blocked",
        "This event is not approved for publication.",
        403,
      );
      fail(
        epoch(String(e.starts_at)) > Date.now(),
        "The event must start in the future.",
      );
    }
    if (status === "completed")
      fail(epoch(String(e.ends_at)) <= Date.now(), "The event has not ended.");
    if (status === "draft")
      fail(
        epoch(String(e.starts_at)) > Date.now(),
        "An event that has started cannot be unpublished.",
      );
    await db
      .prepare("UPDATE events SET status=?,updated_at=? WHERE id=?")
      .run(status, now(), eventId);
    if (status === "cancelled") {
      for (const r of await db
        .prepare(
          "SELECT id,user_id FROM registrations WHERE event_id=? AND status<>'cancelled'",
        )
        .all(eventId))
        await notify(
          db,
          String(r.user_id),
          "event_cancelled",
          "Event cancelled",
          `${e.title} has been cancelled by its organizer.`,
        );
      await db
        .prepare(
          "UPDATE tickets SET revoked_at=? WHERE registration_id IN(SELECT id FROM registrations WHERE event_id=?) AND revoked_at IS NULL",
        )
        .run(now(), eventId);
      await db
        .prepare("UPDATE registrations SET status='cancelled' WHERE event_id=?")
        .run(eventId);
    }
    await audit(db, actor.profileId, `event.${status}`, "event", eventId);
  });
}
