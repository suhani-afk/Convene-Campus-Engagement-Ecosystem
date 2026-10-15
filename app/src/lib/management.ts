import { z } from "zod";
import { transaction, id, now, audit, notify } from "./sqlite";
import {
  requireOrganization,
  requireAdmin,
  getActor,
  ownsUpload,
  type Actor,
} from "./authorization";
import { fail } from "./errors";
import { profileSchema, preferenceSchema, uuid } from "./validation";
import { emailConfigured } from "./mail";
export async function recordEventView(actor: Actor, eventId: string) {
  uuid.parse(eventId);
  return await transaction(async (db) => {
    const a = await getActor(db, actor.authId, actor.version);
    const e = await db
      .prepare(
        "SELECT e.id FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE e.id=? AND e.status='published' AND o.is_approved=1 AND COALESCE(s.moderation,'allowed')='allowed' AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?)",
      )
      .get(eventId, a.collegeId || "");
    fail(e, "Event not found.", 404);
    await db
      .prepare(
        "INSERT INTO event_views(user_id,event_id,viewed_at) VALUES(?,?,?) ON CONFLICT(user_id,event_id) DO UPDATE SET viewed_at=excluded.viewed_at",
      )
      .run(a.profileId, eventId, now());
  });
}
export async function updateProfile(actor: Actor, input: unknown) {
  const v = profileSchema.parse(input);
  return await transaction(async (db) => {
    const a = await getActor(db, actor.authId, actor.version);
    await ownsUpload(db, a, v.avatarUrl);
    await db
      .prepare(
        "UPDATE users SET display_name=?,department=?,study_year=?,avatar_url=? WHERE id=?",
      )
      .run(v.name, v.department, v.studyYear, v.avatarUrl || null, a.profileId);
  });
}
export async function updatePreferences(actor: Actor, input: unknown) {
  const v = preferenceSchema.parse(input);
  fail(
    !v.emailEnabled || emailConfigured(),
    "Email delivery is not configured.",
    503,
  );
  return await transaction(async (db) => {
    await getActor(db, actor.authId, actor.version);
    await db
      .prepare(
        "INSERT INTO notification_preferences(user_id,in_app,email_enabled) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET in_app=excluded.in_app,email_enabled=excluded.email_enabled",
      )
      .run(actor.profileId, Number(v.inApp), Number(v.emailEnabled));
  });
}
export async function markNotificationsRead(
  actor: Actor,
  notificationId?: string,
) {
  if (notificationId) uuid.parse(notificationId);
  return await transaction(async (db) => {
    await getActor(db, actor.authId, actor.version);
    if (notificationId)
      await db
        .prepare("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?")
        .run(notificationId, actor.profileId);
    else
      await db
        .prepare("UPDATE notifications SET is_read=1 WHERE user_id=?")
        .run(actor.profileId);
  });
}
const teamSchema = z.object({
  organizationId: z.string().uuid(),
  email: z.email().trim().toLowerCase().optional(),
  memberId: z.string().uuid().optional(),
  role: z.enum(["manager", "editor", "viewer"]),
  remove: z.boolean().optional(),
  permissions: z
    .record(
      z.enum(["events", "registrations", "attendance", "analytics"]),
      z.boolean(),
    )
    .optional(),
});
export async function manageTeam(actor: Actor, input: unknown) {
  const v = teamSchema.parse(input);
  return await transaction(async (db) => {
    await requireOrganization(db, actor, v.organizationId, "team");
    if (v.memberId) {
      const member = await db
        .prepare(
          "SELECT * FROM organization_members WHERE id=? AND organization_id=?",
        )
        .get(v.memberId, v.organizationId);
      fail(member, "Member not found.", 404);
      fail(
        member.role !== "owner" && member.user_id !== actor.profileId,
        "You cannot change your own access or an owner’s access.",
        403,
      );
      if (v.remove) {
        await db
          .prepare("DELETE FROM organization_members WHERE id=?")
          .run(v.memberId);
        await audit(
          db,
          actor.profileId,
          "team.removed",
          "organization",
          v.organizationId,
          { memberId: v.memberId },
        );
        return;
      }
      await db
        .prepare("UPDATE organization_members SET role=? WHERE id=?")
        .run(v.role, v.memberId);
      await db
        .prepare("DELETE FROM member_permissions WHERE member_id=?")
        .run(v.memberId);
      if (v.permissions)
        for (const [permission, allowed] of Object.entries(v.permissions))
          await db
            .prepare(
              "INSERT INTO member_permissions(member_id,permission,allowed) VALUES(?,?,?)",
            )
            .run(v.memberId, permission, Number(allowed));
      await notify(
        db,
        String(member.user_id),
        "team",
        "Team access updated",
        "Your organization role or permissions have changed.",
      );
    } else {
      fail(v.email, "Enter the email of an existing Convene account.");
      const user = await db
        .prepare(
          "SELECT profile_id FROM auth_users WHERE email=? COLLATE NOCASE AND status='active'",
        )
        .get(v.email);
      fail(user, "An active Convene account with this email is required.");
      fail(
        user.profile_id !== actor.profileId,
        "You cannot change your own access.",
        403,
      );
      fail(
        !(await db
          .prepare(
            "SELECT id FROM organization_members WHERE organization_id=? AND user_id=?",
          )
          .get(v.organizationId, String(user.profile_id))),
        "This account is already a member.",
        409,
      );
      await db
        .prepare(
          "INSERT INTO organization_members(id,organization_id,user_id,role) VALUES(?,?,?,?)",
        )
        .run(id(), v.organizationId, String(user.profile_id), v.role);
      await notify(
        db,
        String(user.profile_id),
        "team",
        "You’ve joined a team",
        "An organization owner added you to their campus team. Open your organizer workspace to review access.",
      );
    }
    await audit(
      db,
      actor.profileId,
      v.memberId ? "team.updated" : "team.added",
      "organization",
      v.organizationId,
      { memberId: v.memberId, role: v.role, permissions: v.permissions },
    );
  });
}
export async function requestOrganization(actor: Actor, input: unknown) {
  const v = z
    .object({
      name: z.string().trim().min(3).max(100),
      category: z.string().trim().min(2).max(60),
      description: z.string().trim().min(20).max(2000),
    })
    .parse(input);
  return await transaction(async (db) => {
    const current = await getActor(db, actor.authId, actor.version);
    fail(
      current.collegeId,
      "Set up a college account before requesting an organization.",
    );
    fail(
      Number(
        (await db
          .prepare(
            "SELECT COUNT(*) n FROM organizations o JOIN organization_members m ON m.organization_id=o.id WHERE m.user_id=? AND o.is_approved=0",
          )
          .get(current.profileId))!.n,
      ) < 3,
      "You already have three pending requests.",
    );
    fail(
      !(await db
        .prepare("SELECT id FROM organizations WHERE college_id=? AND name=?")
        .get(current.collegeId, v.name)),
      "An organization with this name already exists.",
    );
    const key = id();
    await db
      .prepare(
        "INSERT INTO organizations(id,college_id,name,category,description,is_approved,is_demo) VALUES(?,?,?,?,?,0,0)",
      )
      .run(key, current.collegeId, v.name, v.category, v.description);
    await db
      .prepare(
        "INSERT INTO organization_members(id,organization_id,user_id,role) VALUES(?,?,?,'owner')",
      )
      .run(id(), key, current.profileId);
    await audit(
      db,
      current.profileId,
      "organization.requested",
      "organization",
      key,
    );
    for (const admin of await db
      .prepare("SELECT user_id FROM user_roles WHERE role='admin'")
      .all())
      await notify(
        db,
        String(admin.user_id),
        "organization_request",
        "Organization approval requested",
        `${v.name} is awaiting review.`,
      );
    return key;
  });
}
const adminSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("account"),
    userId: z.string().uuid(),
    status: z.enum(["active", "suspended"]).optional(),
    role: z.enum(["student", "organizer", "admin"]).optional(),
    grant: z.boolean().optional(),
  }),
  z.object({
    operation: z.literal("organization"),
    organizationId: z.string().uuid(),
    approved: z.boolean(),
  }),
  z.object({
    operation: z.literal("moderation"),
    eventId: z.string().uuid(),
    blocked: z.boolean(),
  }),
]);
export async function administer(actor: Actor, input: unknown) {
  const v = adminSchema.parse(input);
  return await transaction(async (db) => {
    await requireAdmin(db, actor);
    if (v.operation === "account") {
      const target = await db
        .prepare("SELECT id,profile_id FROM auth_users WHERE id=?")
        .get(v.userId);
      fail(
        target,
        "Authenticated account not found. Seed profiles cannot be managed as accounts.",
        404,
      );
      fail(
        target.profile_id !== actor.profileId,
        "Use a second administrator to change your own platform access.",
        403,
      );
      fail(v.status || v.role, "Choose an account action.");
      if (v.status)
        await db
          .prepare(
            "UPDATE auth_users SET status=?,session_version=session_version+1 WHERE id=?",
          )
          .run(v.status, v.userId);
      if (v.role) {
        fail(
          v.role !== "student" || v.grant !== false,
          "Every account retains its student role.",
        );
        if (v.grant)
          await db
            .prepare(
              "INSERT OR IGNORE INTO user_roles(user_id,role) VALUES(?,?)",
            )
            .run(String(target.profile_id), v.role);
        else
          await db
            .prepare("DELETE FROM user_roles WHERE user_id=? AND role=?")
            .run(String(target.profile_id), v.role);
      }
      await audit(
        db,
        actor.profileId,
        "admin.account_updated",
        "user",
        String(target.profile_id),
        v,
      );
    } else if (v.operation === "organization") {
      fail(
        await db
          .prepare("SELECT id FROM organizations WHERE id=?")
          .get(v.organizationId),
        "Organization not found.",
        404,
      );
      await db
        .prepare("UPDATE organizations SET is_approved=? WHERE id=?")
        .run(Number(v.approved), v.organizationId);
      if (v.approved)
        for (const member of await db
          .prepare(
            "SELECT m.user_id FROM organization_members m JOIN auth_users a ON a.profile_id=m.user_id WHERE m.organization_id=?",
          )
          .all(v.organizationId)) {
          await db
            .prepare(
              "INSERT OR IGNORE INTO user_roles(user_id,role) VALUES(?,'organizer')",
            )
            .run(String(member.user_id));
          await notify(
            db,
            String(member.user_id),
            "organization",
            "Organization approved",
            "Your organization has been approved. Your organizer workspace is ready.",
          );
        }
      await audit(
        db,
        actor.profileId,
        "admin.organization_reviewed",
        "organization",
        v.organizationId,
        { approved: v.approved },
      );
    } else {
      fail(
        await db.prepare("SELECT id FROM events WHERE id=?").get(v.eventId),
        "Event not found.",
        404,
      );
      await db
        .prepare(
          "INSERT INTO event_settings(event_id,moderation) VALUES(?,?) ON CONFLICT(event_id) DO UPDATE SET moderation=excluded.moderation",
        )
        .run(v.eventId, v.blocked ? "blocked" : "allowed");
      await audit(
        db,
        actor.profileId,
        "admin.event_moderated",
        "event",
        v.eventId,
        {
          blocked: v.blocked,
        },
      );
    }
  });
}
