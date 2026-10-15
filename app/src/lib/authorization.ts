import type { DatabaseConnection as DatabaseSync } from "./sqlite";
import { read } from "./sqlite";
import { fail } from "./errors";
export type Actor = {
  authId: string;
  profileId: string;
  name: string;
  email: string;
  collegeId: string | null;
  roles: string[];
  version: number;
};
export type Permission =
  | "events"
  | "registrations"
  | "attendance"
  | "analytics"
  | "team";
export async function getActor(
  db: DatabaseSync,
  authId: string,
  version?: number,
): Promise<Actor> {
  const a = (await db
    .prepare(
      "SELECT a.id authId,a.profile_id profileId,a.status,a.session_version version,u.display_name name,a.email,u.college_id collegeId,u.is_demo FROM auth_users a JOIN users u ON u.id=a.profile_id WHERE a.id=?",
    )
    .get(authId)) as
    | (Actor & {
        status: string;
        is_demo: number;
      })
    | undefined;
  fail(
    a &&
      a.status === "active" &&
      a.is_demo === 0 &&
      (version === undefined || version === a.version),
    "Please sign in again.",
    401,
  );
  a.roles = (
    await db
      .prepare("SELECT role FROM user_roles WHERE user_id=?")
      .all(a.profileId)
  ).map((r) => String(r.role));
  return a;
}
export const refreshActor = async (actor: Actor) =>
  await read(async (db) => await getActor(db, actor.authId, actor.version));
export async function requireAdmin(db: DatabaseSync, actor: Actor) {
  const a = await getActor(db, actor.authId, actor.version);
  fail(a.roles.includes("admin"), "Administrator access required.", 403);
  return a;
}
const defaults: Record<string, Permission[]> = {
  owner: ["events", "registrations", "attendance", "analytics", "team"],
  manager: ["events", "registrations", "attendance", "analytics"],
  editor: ["events"],
  viewer: ["analytics"],
};
export async function requireOrganization(
  db: DatabaseSync,
  actor: Actor,
  orgId: string,
  permission: Permission,
) {
  const current = await getActor(db, actor.authId, actor.version);
  if (current.roles.includes("admin")) {
    fail(
      await db.prepare("SELECT id FROM organizations WHERE id=?").get(orgId),
      "Organization not found.",
      404,
    );
    return { id: "admin", role: "owner" };
  }
  const m = (await db
    .prepare(
      "SELECT m.id,m.role,o.is_approved FROM organization_members m JOIN organizations o ON o.id=m.organization_id WHERE m.organization_id=? AND m.user_id=?",
    )
    .get(orgId, current.profileId)) as
    | {
        id: string;
        role: string;
        is_approved: number;
      }
    | undefined;
  fail(
    m && m.is_approved === 1,
    "You do not have access to this organization.",
    403,
  );
  const override =
    permission !== "team"
      ? await db
          .prepare(
            "SELECT allowed FROM member_permissions WHERE member_id=? AND permission=?",
          )
          .get(m.id, permission)
      : undefined;
  fail(
    override ? override.allowed === 1 : defaults[m.role]?.includes(permission),
    "This operation is not permitted for your team role.",
    403,
  );
  return m;
}
export async function authorizedEvent(
  db: DatabaseSync,
  actor: Actor,
  eventId: string,
  permission: Permission,
) {
  const event = await db
    .prepare("SELECT * FROM events WHERE id=?")
    .get(eventId);
  fail(event, "Event not found.", 404);
  await requireOrganization(
    db,
    actor,
    String(event.organization_id),
    permission,
  );
  return event;
}
export async function ownsUpload(
  db: DatabaseSync,
  actor: Actor,
  url?: string | null,
) {
  if (!url) return;
  const upload = await db
    .prepare("SELECT owner_id FROM uploads WHERE id=?")
    .get(url.split("/").pop()!);
  fail(
    upload?.owner_id === actor.authId,
    "Select an image uploaded by your account.",
    403,
  );
}
export async function organizationPermissions(
  db: DatabaseSync,
  actor: Actor,
  orgId: string,
): Promise<Permission[]> {
  const permissions: Permission[] = [];
  for (const p of [
    "events",
    "registrations",
    "attendance",
    "analytics",
    "team",
  ] as Permission[]) {
    try {
      await requireOrganization(db, actor, orgId, p);
      permissions.push(p);
    } catch {}
  }
  return permissions;
}
