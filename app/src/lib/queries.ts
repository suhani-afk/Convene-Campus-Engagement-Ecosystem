import { read, isPostgres } from "./sqlite";
import {
  getActor,
  requireOrganization,
  requireAdmin,
  authorizedEvent,
  type Actor,
  type Permission,
  organizationPermissions,
} from "./authorization";
import { fail } from "./errors";
import { epoch } from "./time";
import { categories as experienceCategories, categoryId } from "./categories";
export type EventRecord = {
  format?: string;
  skills?: string;
  cost?: number;
  minutes?: number;
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  organization_id: string;
  venue_id: string | null;
  starts_at: string;
  ends_at: string;
  registration_opens_at: string;
  registration_closes_at: string;
  capacity: number;
  poster_url: string | null;
  organization_name: string;
  college_id: string;
  college_name: string;
  is_demo: number;
  venue_name: string | null;
  location: string | null;
  confirmed_count: number;
  visibility: string;
  requirements: string;
  department: string | null;
  min_year: number | null;
  moderation: string;
  created_by: string;
};
export type RegistrationRecord = {
  user_id?: string;
  id: string;
  status: string;
  registered_at: string;
  ticket_id: string | null;
  checked_in_at: string | null;
  event_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  event_status: string;
  category: string;
  venue_name: string | null;
  organization_name: string;
  poster_url: string | null;
  display_name?: string;
  email?: string;
  is_demo?: number;
};
const selectEvent = `SELECT e.*,m.format,m.skills,m.cost,m.minutes,o.name organization_name,o.college_id,o.is_demo,c.name college_name,v.name venue_name,v.location,COALESCE(s.visibility,'public') visibility,COALESCE(s.moderation,'allowed') moderation,COALESCE(s.requirements,'') requirements,s.department,s.min_year,(SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.status='confirmed') confirmed_count FROM events e JOIN organizations o ON o.id=e.organization_id JOIN colleges c ON c.id=o.college_id LEFT JOIN venues v ON v.id=e.venue_id LEFT JOIN event_settings s ON s.event_id=e.id LEFT JOIN growth_event_meta m ON m.event_id=e.id`;
const visible = `e.status='published' AND o.is_approved=1 AND COALESCE(s.moderation,'allowed')='allowed'`;
const timeSql = (field: string) =>
  isPostgres()
    ? `EXTRACT(EPOCH FROM (CASE WHEN ${field} ~ '(Z|[+-][0-9]{2}:[0-9]{2})$' THEN ${field}::timestamptz ELSE ${field}::timestamp AT TIME ZONE 'Asia/Kolkata' END))`
    : `julianday(${field},CASE WHEN ${field} GLOB '*Z' OR ${field} GLOB '*[+-][0-9][0-9]:[0-9][0-9]' THEN '+0 minutes' ELSE '-330 minutes' END)`;
const parameterTimeSql = () =>
  isPostgres() ? "EXTRACT(EPOCH FROM ?::timestamptz)" : "julianday(?)";
const trendDateSql = () =>
  isPostgres()
    ? `TO_CHAR(TO_TIMESTAMP(${timeSql("r.registered_at")}) AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`
    : `strftime('%Y-%m-%d',${timeSql("r.registered_at")},'+330 minutes')`;
async function query<T>(sql: string, ...args: unknown[]): Promise<T> {
  return read(async (db) => (await db.prepare(sql).all(...args)) as T);
}
export async function lookupData() {
  const [colleges, organizations, venues, categories] = await Promise.all([
    query<{ id: string; name: string; city: string }[]>(
      "SELECT id,name,city FROM colleges ORDER BY name",
    ),
    query<{ id: string; name: string; college_id: string }[]>(
      "SELECT id,name,college_id FROM organizations WHERE is_approved=1 ORDER BY name",
    ),
    query<
      {
        id: string;
        name: string;
        college_id: string;
        location: string | null;
      }[]
    >("SELECT id,name,college_id,location FROM venues ORDER BY name"),
    query<{ category: string }[]>(
      "SELECT DISTINCT category FROM events ORDER BY category",
    ),
  ]);
  return {
    colleges,
    organizations,
    venues,
    categories: experienceCategories.map((c) => c[1]),
  };
}
export async function discoverEvents(
  filters: Record<string, string | undefined> = {},
  actor?: Actor | null,
) {
  const parts = [
    visible,
    `(COALESCE(s.visibility,'public')='public' OR o.college_id=?)`,
    `${timeSql("e.ends_at")}>=${parameterTimeSql()}`,
  ];
  const args: unknown[] = [actor?.collegeId || "", new Date().toISOString()];
  if (filters.q) {
    parts.push("e.title LIKE ? ESCAPE '\\'");
    args.push(`%${filters.q.slice(0, 160).replace(/[\\%_]/g, "\\$&")}%`);
  }
  if (filters.category) {
    const stored = await query<{ category: string }[]>(
      "SELECT DISTINCT category FROM events",
    );
    const compatible = stored
      .filter((c) => categoryId(c.category) === categoryId(filters.category!))
      .map((c) => c.category);
    parts.push(
      `e.category IN (${compatible.length ? compatible.map(() => "?").join(",") : "?"})`,
    );
    args.push(...(compatible.length ? compatible : [filters.category]));
  }
  if (filters.college) {
    parts.push("o.college_id=?");
    args.push(filters.college);
  }
  if (filters.organization) {
    parts.push("o.id=?");
    args.push(filters.organization);
  }
  if (filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
    parts.push(`${timeSql("e.starts_at")}>=${parameterTimeSql()}`);
    args.push(`${filters.date}T00:00:00+05:30`);
  }
  const page = Math.min(
      10000,
      Math.max(1, Math.floor(Number(filters.page) || 1)),
    ),
    size = 9;
  const where = parts.join(" AND ");
  const [rows, counts] = await Promise.all([
    query<EventRecord[]>(
      `${selectEvent} WHERE ${where} ORDER BY ${filters.sort === "popular" ? "confirmed_count DESC, " : ""}${filters.sort === "newest" ? "e.created_at DESC, " : ""}${timeSql("e.starts_at")} ASC LIMIT ? OFFSET ?`,
      ...args,
      size,
      (page - 1) * size,
    ),
    query<
      {
        n: number;
      }[]
    >(
      `SELECT COUNT(*) n FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE ${where}`,
      ...args,
    ),
  ]);
  return {
    events: rows.map((e) => ({
      ...e,
      confirmed_count: Number(e.confirmed_count),
    })),
    total: Number(counts[0]?.n || 0),
    page,
    pages: Math.ceil(Number(counts[0]?.n || 0) / size),
  };
}
export async function eventDetails(eventId: string, actor?: Actor | null) {
  const rows = await query<EventRecord[]>(
    `${selectEvent} WHERE e.id=? AND ${visible} AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?)`,
    eventId,
    actor?.collegeId || "",
  );
  const e = rows[0];
  if (!e) return null;
  return { ...e, confirmed_count: Number(e.confirmed_count) };
}
export async function recentDiscoveries(actor: Actor) {
  await read(async (db) => await getActor(db, actor.authId, actor.version));
  return query<EventRecord[]>(
    `${selectEvent} JOIN event_views ev ON ev.event_id=e.id WHERE ev.user_id=? AND ${visible} AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?) ORDER BY ev.viewed_at DESC LIMIT 3`,
    actor.profileId,
    actor.collegeId || "",
  );
}
export async function personalRegistrations(actor: Actor) {
  await read(async (db) => await getActor(db, actor.authId, actor.version));
  return query<RegistrationRecord[]>(
    `SELECT r.id,r.status,r.registered_at,t.id ticket_id,a.checked_in_at,e.id event_id,e.title,e.starts_at,e.ends_at,e.status event_status,e.category,e.poster_url,v.name venue_name,o.name organization_name FROM registrations r JOIN events e ON e.id=r.event_id JOIN organizations o ON o.id=e.organization_id LEFT JOIN venues v ON v.id=e.venue_id LEFT JOIN tickets t ON t.registration_id=r.id LEFT JOIN attendance a ON a.ticket_id=t.id WHERE r.user_id=? ORDER BY ${timeSql("e.starts_at")} DESC`,
    actor.profileId,
  );
}
export async function profileData(actor: Actor) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const profile = await db
      .prepare("SELECT * FROM users WHERE id=?")
      .get(actor.profileId);
    fail(profile, "Profile not found.", 404);
    return Object.assign(profile, {
      colleges: profile.college_id
        ? await db
            .prepare("SELECT * FROM colleges WHERE id=?")
            .get(profile.college_id)
        : null,
      auth_users: await db
        .prepare(
          "SELECT email_verified,created_at FROM auth_users WHERE profile_id=?",
        )
        .get(actor.profileId),
      notification_preferences: await db
        .prepare("SELECT * FROM notification_preferences WHERE user_id=?")
        .get(actor.profileId),
    });
  });
}
export async function notificationsData(actor: Actor, offset = 0) {
  await read((db) => getActor(db, actor.authId, actor.version));
  return query<Record<string, any>[]>(
    "SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30 OFFSET ?",
    actor.profileId,
    Math.max(0, offset),
  );
}
export async function userOrganizations(actor: Actor) {
  return await read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const rows = (actor.roles.includes("admin")
      ? await db
          .prepare(
            "SELECT o.*,c.name college_name FROM organizations o JOIN colleges c ON c.id=o.college_id ORDER BY o.name",
          )
          .all()
      : await db
          .prepare(
            "SELECT o.*,c.name college_name,m.role FROM organization_members m JOIN organizations o ON o.id=m.organization_id JOIN colleges c ON c.id=o.college_id WHERE m.user_id=? ORDER BY o.name",
          )
          .all(actor.profileId)) as unknown as {
      id: string;
      name: string;
      is_approved: number;
      is_demo: number;
      college_id: string;
      college_name: string;
      role?: string;
    }[];
    return await Promise.all(
      rows.map(async (o) => ({
        ...o,
        permissions: await organizationPermissions(db, actor, o.id),
      })),
    );
  });
}
export async function organizationContext(
  actor: Actor,
  requested?: string,
  permission?: Permission,
) {
  const all = await userOrganizations(actor),
    org =
      all.find((o) => o.id === requested) ||
      (requested ? undefined : all.find((o) => o.is_approved === 1));
  fail(org, "Choose an approved organization to open this workspace.", 403);
  if (permission)
    await read(
      async (db) => await requireOrganization(db, actor, org.id, permission),
    );
  return { org, organizations: all };
}
export async function organizationEvents(
  actor: Actor,
  orgId: string,
  permission: Permission = "events",
) {
  await read(
    async (db) => await requireOrganization(db, actor, orgId, permission),
  );
  const rows = await query<EventRecord[]>(
    `${selectEvent} WHERE e.organization_id=? ORDER BY ${timeSql("e.starts_at")} DESC`,
    orgId,
  );
  return rows.map((e) => ({
    ...e,
    confirmed_count: Number(e.confirmed_count),
  }));
}
export async function editableEvent(actor: Actor, eventId: string) {
  return await read(async (db) => {
    await authorizedEvent(db, actor, eventId, "events");
    return (await db
      .prepare(`${selectEvent} WHERE e.id=?`)
      .get(eventId)) as unknown as EventRecord;
  });
}
export async function eventParticipants(
  actor: Actor,
  eventId: string,
  query = "",
  status = "",
  page = 1,
  size = 25,
) {
  return await read(async (db) => {
    const event = await authorizedEvent(db, actor, eventId, "registrations");
    const params: (string | number)[] = [eventId];
    let where = "r.event_id=?";
    if (query) {
      where += " AND (u.display_name LIKE ? OR u.email LIKE ?)";
      params.push(`%${query.slice(0, 100)}%`, `%${query.slice(0, 100)}%`);
    }
    if (["confirmed", "cancelled", "waitlisted"].includes(status)) {
      where += " AND r.status=?";
      params.push(status);
    }
    const count = Number(
      (await db
        .prepare(
          `SELECT COUNT(*) n FROM registrations r JOIN users u ON u.id=r.user_id WHERE ${where}`,
        )
        .get(...params))!.n,
    );
    const rows = (await db
      .prepare(
        `SELECT r.id,r.user_id,r.status,r.registered_at,u.display_name,u.email,u.is_demo,t.id ticket_id,a.checked_in_at FROM registrations r JOIN users u ON u.id=r.user_id LEFT JOIN tickets t ON t.registration_id=r.id LEFT JOIN attendance a ON a.ticket_id=t.id WHERE ${where} ORDER BY r.registered_at DESC LIMIT ? OFFSET ?`,
      )
      .all(
        ...params,
        size,
        (Math.max(1, page) - 1) * size,
      )) as unknown as RegistrationRecord[];
    return { event, rows, total: count, pages: Math.ceil(count / size) };
  });
}
export async function analytics(actor: Actor, orgId: string) {
  return await read(async (db) => {
    await requireOrganization(db, actor, orgId, "analytics");
    const counts = (await db
      .prepare(
        `SELECT COUNT(*) events,COALESCE(SUM(CASE WHEN status='published' THEN 1 ELSE 0 END),0) published,COALESCE(SUM(capacity),0) capacity FROM events WHERE organization_id=?`,
      )
      .get(orgId))!;
    const registered = Number(
      (await db
        .prepare(
          "SELECT COUNT(*) n FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed'",
        )
        .get(orgId))!.n,
    );
    const attended = Number(
      (await db
        .prepare(
          "SELECT COUNT(*) n FROM attendance a JOIN tickets t ON t.id=a.ticket_id JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed'",
        )
        .get(orgId))!.n,
    );
    const eligibleAttendance = Number(
      (await db
        .prepare(
          `SELECT COUNT(*) n FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed' AND ${timeSql("e.ends_at")}<${parameterTimeSql()}`,
        )
        .get(orgId, new Date().toISOString()))!.n,
    );
    const completedAttended = Number(
      (await db
        .prepare(
          `SELECT COUNT(*) n FROM attendance a JOIN tickets t ON t.id=a.ticket_id JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed' AND ${timeSql("e.ends_at")}<${parameterTimeSql()}`,
        )
        .get(orgId, new Date().toISOString()))!.n,
    );
    const trends = (
      await db
        .prepare(
          `SELECT ${trendDateSql()} date,COUNT(*) registrations FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.organization_id=? AND r.status='confirmed' GROUP BY date ORDER BY date DESC LIMIT 30`,
        )
        .all(orgId)
    ).reverse() as unknown as {
      date: string;
      registrations: number;
    }[];
    const categories = (await db
      .prepare(
        "SELECT category name,COUNT(*) value FROM events WHERE organization_id=? GROUP BY category",
      )
      .all(orgId)) as unknown as {
      name: string;
      value: number;
    }[];
    const performance = (await db
      .prepare(
        `SELECT e.title name,COUNT(CASE WHEN r.status='confirmed' THEN 1 END) registrations FROM events e LEFT JOIN registrations r ON r.event_id=e.id WHERE e.organization_id=? GROUP BY e.id ORDER BY registrations DESC LIMIT 8`,
      )
      .all(orgId)) as unknown as {
      name: string;
      registrations: number;
    }[];
    let canSeeParticipants = false;
    try {
      await requireOrganization(db, actor, orgId, "registrations");
      canSeeParticipants = true;
    } catch {}
    const recent = (canSeeParticipants
      ? await db
          .prepare(
            `SELECT u.display_name,e.title,r.registered_at,u.is_demo FROM registrations r JOIN users u ON u.id=r.user_id JOIN events e ON e.id=r.event_id WHERE e.organization_id=? ORDER BY r.registered_at DESC LIMIT 6`,
          )
          .all(orgId)
      : []) as unknown as {
      display_name: string;
      title: string;
      registered_at: string;
      is_demo: number;
    }[];
    const upcoming = Number(
      (await db
        .prepare(
          `SELECT COUNT(*) n FROM events e WHERE organization_id=? AND status='published' AND ${timeSql("e.starts_at")}>${parameterTimeSql()}`,
        )
        .get(orgId, new Date().toISOString()))!.n,
    );
    return {
      events: Number(counts.events),
      published: Number(counts.published),
      capacity: Number(counts.capacity),
      registered,
      attended,
      upcoming,
      attendanceRate: eligibleAttendance
        ? (completedAttended / eligibleAttendance) * 100
        : 0,
      capacityRate: Number(counts.capacity)
        ? (registered / Number(counts.capacity)) * 100
        : 0,
      trends,
      categories,
      performance,
      recent,
    };
  });
}
export async function teamData(actor: Actor, orgId: string) {
  return await read(async (db) => {
    await requireOrganization(db, actor, orgId, "team");
    const members = (await db
      .prepare(
        "SELECT m.id,m.role,m.joined_at,u.display_name,u.email,u.is_demo,u.id user_id FROM organization_members m JOIN users u ON u.id=m.user_id WHERE m.organization_id=? ORDER BY m.joined_at",
      )
      .all(orgId)) as unknown as {
      id: string;
      role: string;
      joined_at: string;
      display_name: string;
      email: string;
      is_demo: number;
      user_id: string;
    }[];
    const logs = await db
      .prepare(
        "SELECT a.*,u.display_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE a.entity_type='organization' AND a.entity_id=? ORDER BY a.created_at DESC LIMIT 12",
      )
      .all(orgId);
    return {
      members: await Promise.all(
        members.map(async (m) => ({
          ...m,
          permissions: (await db
            .prepare(
              "SELECT permission,allowed FROM member_permissions WHERE member_id=?",
            )
            .all(m.id)) as unknown as {
            permission: string;
            allowed: number;
          }[],
        })),
      ),
      logs,
    };
  });
}
export async function adminData(actor: Actor, query = "", page = 1) {
  return await read(async (db) => {
    await requireAdmin(db, actor);
    const search = `%${query.slice(0, 100)}%`;
    const users = await db
      .prepare(
        "SELECT a.id,a.status,a.email,a.email_verified,u.id profile_id,u.display_name,u.is_demo,GROUP_CONCAT(ur.role) roles FROM auth_users a JOIN users u ON u.id=a.profile_id LEFT JOIN user_roles ur ON ur.user_id=u.id WHERE u.display_name LIKE ? OR a.email LIKE ? GROUP BY a.id ORDER BY a.created_at DESC LIMIT 20 OFFSET ?",
      )
      .all(search, search, (Math.max(1, page) - 1) * 20);
    const userTotal = Number(
      (await db
        .prepare(
          "SELECT COUNT(*) n FROM auth_users a JOIN users u ON u.id=a.profile_id WHERE u.display_name LIKE ? OR a.email LIKE ?",
        )
        .get(search, search))!.n,
    );
    const organizations = await db
      .prepare(
        "SELECT o.*,c.name college_name FROM organizations o JOIN colleges c ON c.id=o.college_id ORDER BY o.is_approved,o.name",
      )
      .all();
    const colleges = await db
      .prepare(
        "SELECT c.*,COUNT(DISTINCT o.id) organizations,COUNT(DISTINCT u.id) profiles FROM colleges c LEFT JOIN organizations o ON o.college_id=c.id LEFT JOIN users u ON u.college_id=c.id GROUP BY c.id",
      )
      .all();
    const events = await db
      .prepare(
        "SELECT e.id,e.title,e.status,o.name organization_name,COALESCE(s.moderation,'allowed') moderation FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id ORDER BY e.updated_at DESC LIMIT 100",
      )
      .all();
    const logs = await db
      .prepare(
        "SELECT a.*,u.display_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 30",
      )
      .all();
    const count = async (table: string) =>
      Number((await db.prepare(`SELECT COUNT(*) n FROM ${table}`).get())!.n);
    return {
      users,
      userTotal,
      organizations,
      colleges,
      events,
      logs,
      counts: {
        accounts: await count("auth_users"),
        profiles: await count("users"),
        events: await count("events"),
        organizations: await count("organizations"),
        registrations: await count("registrations"),
      },
    };
  });
}
