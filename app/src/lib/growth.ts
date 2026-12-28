import { z } from "zod";
import {
  read,
  transaction,
  id,
  now,
  audit,
  notify,
  type DatabaseConnection as DB,
} from "./sqlite";
import {
  getActor,
  requireAdmin,
  requireOrganization,
  type Actor,
} from "./authorization";
import { fail } from "./errors";
import { categories, categoryId } from "./categories";
import { epoch } from "./time";

export type Row = Record<string, any>;
const text = z.string().trim().max(2000);
const title = z.string().trim().min(3).max(160);
const uuid = z.string().uuid();
const flag = (v: unknown) =>
  v === true || v === "on" || v === "true" || v === 1;
export function strings(value: unknown): string[] {
  if (Array.isArray(value))
    return value
      .map(String)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
  if (typeof value !== "string") return [];
  try {
    const p = JSON.parse(value);
    if (Array.isArray(p)) return strings(p);
  } catch {}
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}
const jsonList = (value: unknown) =>
  JSON.stringify(strings(value).map((s) => s.slice(0, 100)));
const safeUrl = (value: unknown) => {
  if (!value) return "";
  const url = z.url().max(1000).parse(value);
  fail(
    ["https:", "http:"].includes(new URL(url).protocol),
    "Use an HTTP or HTTPS link.",
  );
  return url;
};
const date = (value: unknown) => {
  const d = text.parse(value);
  fail(d.length > 0 && Number.isFinite(epoch(d)), "Choose a valid date.");
  return new Date(epoch(d)).toISOString();
};
const cat = (v: unknown) => {
  const s = text.parse(v);
  fail(
    categories.some((c) => c[0] === s || c[1] === s),
    "Choose a category.",
  );
  return categoryId(s);
};
const pageNumber = (value = 1) =>
  Math.max(1, Math.min(10000, Math.floor(value) || 1));
const get = (db: DB, sql: string, ...args: any[]) =>
  db.prepare(sql).get(...args);
const all = (db: DB, sql: string, ...args: any[]) =>
  db.prepare(sql).all(...args);
const run = (db: DB, sql: string, ...args: any[]) =>
  db.prepare(sql).run(...args);
async function realUser(db: DB, userId: string) {
  fail(
    await get(
      db,
      "SELECT u.id FROM users u JOIN auth_users a ON a.profile_id=u.id WHERE u.id=? AND u.is_demo=0 AND a.status='active'",
      userId,
    ),
    "Choose an active real account.",
    404,
  );
}
export async function growthAccess(
  db: DB,
  actor: Actor,
  kind: string,
  key: string,
  write = false,
): Promise<Row> {
  uuid.parse(key);
  if (kind === "event") {
    const e = await get(
      db,
      "SELECT e.*,o.college_id,o.is_approved,COALESCE(s.visibility,'public') visibility,COALESCE(s.moderation,'allowed') moderation FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE e.id=?",
      key,
    );
    fail(e, "Event not found.", 404);
    if (write)
      await requireOrganization(db, actor, String(e.organization_id), "events");
    else
      fail(
        e.status === "published" &&
          e.is_approved === 1 &&
          e.moderation === "allowed" &&
          (e.visibility === "public" || e.college_id === actor.collegeId),
        "Event unavailable.",
        404,
      );
    return e;
  }
  if (kind === "opportunity") {
    const o = await get(
      db,
      "SELECT * FROM growth_opportunities WHERE id=?",
      key,
    );
    fail(o, "Opportunity not found.", 404);
    const owner = o.owner_id === actor.profileId;
    if (write) {
      fail(owner && !o.is_demo, "Opportunity owner access required.", 403);
      if (o.organization_id)
        await requireOrganization(
          db,
          actor,
          String(o.organization_id),
          "events",
        );
    } else
      fail(
        owner ||
          (o.status !== "cancelled" &&
            (o.visibility === "public" || o.college_id === actor.collegeId)),
        "Opportunity unavailable.",
        404,
      );
    return o;
  }
  fail(kind === "project", "Unknown activity type.");
  const p = await get(db, "SELECT * FROM growth_projects WHERE id=?", key);
  fail(p, "Project not found.", 404);
  const m = await get(
    db,
    "SELECT role FROM growth_members WHERE project_id=? AND user_id=?",
    key,
    actor.profileId,
  );
  if (write)
    fail(
      m &&
        ["owner", "editor"].includes(String(m.role)) &&
        !p.is_demo &&
        p.moderation === "allowed",
      "Project editor access required.",
      403,
    );
  else
    fail(
      m ||
        (p.published === 1 &&
          p.moderation === "allowed" &&
          (p.visibility === "public" ||
            (p.visibility === "campus" && p.college_id === actor.collegeId))),
      "Project unavailable.",
      404,
    );
  return { ...p, membership: m?.role };
}
export async function attendanceExperience(
  db: DB,
  event: Row,
  userId: string,
  attendanceId: string,
  verifier: string,
) {
  if (userId === verifier) return;
  await run(
    db,
    "INSERT INTO growth_experiences(id,user_id,title,category_id,format,role,occurred_at,event_id,source_key,verification,verifier_id,created_at) VALUES(?,?,?,?,?,'participant',?,?,?,'attendance',?,?) ON CONFLICT(source_key) DO NOTHING",
    id(),
    userId,
    event.title,
    categoryId(String(event.category)),
    "Event",
    event.starts_at,
    event.id,
    `attendance:${attendanceId}`,
    verifier,
    now(),
  );
}
export async function syncAttendance(actor: Actor) {
  return transaction(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const rows = await all(
      db,
      "SELECT e.*,a.id attendance_id,a.checked_in_by FROM attendance a JOIN tickets t ON t.id=a.ticket_id JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id WHERE r.user_id=? ORDER BY a.checked_in_at DESC LIMIT 500",
      actor.profileId,
    );
    for (const r of rows)
      await attendanceExperience(
        db,
        r,
        actor.profileId,
        String(r.attendance_id),
        String(r.checked_in_by),
      );
  });
}
export async function growthPreferences(actor: Actor) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    return (
      (await get(
        db,
        "SELECT * FROM growth_preferences WHERE user_id=?",
        actor.profileId,
      )) || {
        interests: "[]",
        skills: "[]",
        goals: "[]",
        roles: "[]",
        available_days: "[0,1,2,3,4,5,6]",
        max_cost: 0,
        max_minutes: 240,
        campus_only: 0,
        location: "",
        portfolio_public: 0,
        leaderboard_opt_in: 0,
      }
    );
  });
}
export async function groveData(actor: Actor) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const summary = await all(
      db,
      "SELECT category_id,COUNT(*) n FROM growth_experiences WHERE user_id=? AND verification<>'self_reported' GROUP BY category_id",
      actor.profileId,
    );
    const samples = await all(
      db,
      "SELECT * FROM (SELECT x.*,ROW_NUMBER() OVER(PARTITION BY category_id ORDER BY occurred_at DESC,id) rn FROM growth_experiences x WHERE user_id=? AND verification<>'self_reported') ranked WHERE rn<=7",
      actor.profileId,
    );
    return {
      samples,
      counts: Object.fromEntries(
        summary.map((r) => [r.category_id, Number(r.n)]),
      ) as Record<string, number>,
    };
  });
}
export async function feedbackContexts(actor: Actor) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const contexts = await all(
      db,
      "SELECT DISTINCT e.id,e.title,e.starts_at FROM attendance a JOIN tickets t ON t.id=a.ticket_id JOIN registrations r ON r.id=t.registration_id JOIN events e ON e.id=r.event_id WHERE r.user_id=? ORDER BY e.starts_at DESC LIMIT 10",
      actor.profileId,
    );
    const result: {
      id: string;
      title: string;
      people: { id: string; name: string }[];
    }[] = [];
    for (const c of contexts) {
      const people = await all(
        db,
        "SELECT u.id,u.display_name FROM attendance a JOIN tickets t ON t.id=a.ticket_id JOIN registrations r ON r.id=t.registration_id JOIN users u ON u.id=r.user_id JOIN auth_users au ON au.profile_id=u.id WHERE r.event_id=? AND au.status='active' AND u.id<>? ORDER BY u.display_name LIMIT 50",
        c.id,
        actor.profileId,
      );
      if (people.length)
        result.push({
          id: String(c.id),
          title: String(c.title),
          people: people.map((p) => ({
            id: String(p.id),
            name: String(p.display_name),
          })),
        });
    }
    return result;
  });
}
export async function passport(actor: Actor, page = 1, pageSize = 30) {
  const limit = Math.min(500, Math.max(1, Math.trunc(pageSize)));
  await syncAttendance(actor);
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    return {
      experiences: await all(
        db,
        `SELECT x.*,u.display_name verifier FROM growth_experiences x LEFT JOIN users u ON u.id=x.verifier_id WHERE x.user_id=? ORDER BY x.occurred_at DESC,x.id LIMIT ${limit} OFFSET ?`,
        actor.profileId,
        (pageNumber(page) - 1) * limit,
      ),
      total: Number(
        (await get(
          db,
          "SELECT COUNT(*) n FROM growth_experiences WHERE user_id=?",
          actor.profileId,
        ))!.n,
      ),
      feedback: await all(
        db,
        "SELECT f.*,u.display_name author FROM growth_feedback f JOIN users u ON u.id=f.author_id WHERE f.subject_id=? AND f.moderation='allowed' ORDER BY f.created_at DESC LIMIT 30",
        actor.profileId,
      ),
    };
  });
}
export async function publicPortfolio(userId: string, demo = false) {
  uuid.parse(userId);
  return read(async (db) => {
    const user = await get(
      db,
      "SELECT u.id,u.display_name,u.is_demo,c.name college FROM users u LEFT JOIN colleges c ON c.id=u.college_id JOIN growth_preferences p ON p.user_id=u.id WHERE u.id=? AND p.portfolio_public=1 AND u.is_demo=?",
      userId,
      demo ? 1 : 0,
    );
    fail(user, "Portfolio not found.", 404);
    return {
      user,
      experiences: await all(
        db,
        "SELECT id,title,category_id,format,role,occurred_at,responsibilities,outcome,skills,verification,achievement FROM growth_experiences WHERE user_id=? AND shared=1 ORDER BY occurred_at DESC LIMIT 100",
        userId,
      ),
      feedback: await all(
        db,
        "SELECT f.responsibility,f.contribution,f.collaboration,f.strengths,f.next_steps,u.display_name author FROM growth_feedback f JOIN users u ON u.id=f.author_id WHERE f.subject_id=? AND f.shared=1 AND f.moderation='allowed' LIMIT 30",
        userId,
      ),
    };
  });
}
export async function growthList(
  actor: Actor,
  kind: "opportunities" | "projects" | "showcase",
  page = 1,
  query = "",
) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const pattern = `%${query.slice(0, 100)}%`,
      offset = (pageNumber(page) - 1) * 24;
    if (kind === "opportunities")
      return all(
        db,
        "SELECT o.*,u.display_name owner FROM growth_opportunities o JOIN users u ON u.id=o.owner_id WHERE (o.owner_id=? OR (o.status='open' AND (o.visibility='public' OR o.college_id=?))) AND o.title LIKE ? ORDER BY o.created_at DESC LIMIT 24 OFFSET ?",
        actor.profileId,
        actor.collegeId || "",
        pattern,
        offset,
      );
    const visibility =
      kind === "showcase"
        ? "p.published=1 AND p.moderation='allowed' AND (p.visibility='public' OR (p.visibility='campus' AND p.college_id=?))"
        : "(p.owner_id=? OR m.user_id IS NOT NULL OR (p.published=1 AND p.moderation='allowed' AND (p.visibility='public' OR (p.visibility='campus' AND p.college_id=?))))";
    return all(
      db,
      `SELECT p.*,m.role membership FROM growth_projects p LEFT JOIN growth_members m ON m.project_id=p.id AND m.user_id=? WHERE ${visibility} AND p.title LIKE ? ORDER BY p.created_at DESC LIMIT 24 OFFSET ?`,
      actor.profileId,
      ...(kind === "showcase"
        ? [actor.collegeId || ""]
        : [actor.profileId, actor.collegeId || ""]),
      pattern,
      offset,
    );
  });
}
export async function growthDetail(
  actor: Actor,
  kind: "project" | "opportunity",
  key: string,
) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const record = await growthAccess(db, actor, kind, key);
    if (kind === "project")
      return {
        record,
        members: await all(
          db,
          "SELECT m.*,u.display_name FROM growth_members m JOIN users u ON u.id=m.user_id WHERE m.project_id=? LIMIT 100",
          key,
        ),
        items: await all(
          db,
          "SELECT i.*,u.display_name author FROM growth_project_items i JOIN users u ON u.id=i.author_id WHERE i.project_id=? ORDER BY i.created_at DESC LIMIT 100",
          key,
        ),
        applications: [] as Row[],
      };
    return {
      record,
      members:
        record.owner_id === actor.profileId ||
        (await contextualMember(db, "opportunity", key, actor.profileId))
          ? await all(
              db,
              "SELECT a.user_id,u.display_name FROM growth_applications a JOIN users u ON u.id=a.user_id WHERE a.opportunity_id=? AND a.status IN ('accepted','completed') LIMIT 100",
              key,
            )
          : ([] as Row[]),
      items: [] as Row[],
      applications: await all(
        db,
        "SELECT a.*,u.display_name FROM growth_applications a JOIN users u ON u.id=a.user_id WHERE a.opportunity_id=? AND (a.user_id=? OR ?=?) ORDER BY a.created_at LIMIT 100",
        key,
        actor.profileId,
        record.owner_id,
        actor.profileId,
      ),
    };
  });
}
async function contextualMember(
  db: DB,
  type: string,
  key: string,
  userId: string,
) {
  if (type === "project")
    return get(
      db,
      "SELECT user_id FROM growth_members WHERE project_id=? AND user_id=?",
      key,
      userId,
    );
  if (type === "opportunity")
    return get(
      db,
      "SELECT user_id FROM growth_applications WHERE opportunity_id=? AND user_id=? AND status IN ('accepted','completed')",
      key,
      userId,
    );
  return get(
    db,
    "SELECT r.user_id FROM registrations r JOIN tickets t ON t.registration_id=r.id JOIN attendance a ON a.ticket_id=t.id WHERE r.event_id=? AND r.user_id=?",
    key,
    userId,
  );
}
export async function growthMutation(
  actor: Actor,
  action: string,
  input: unknown,
): Promise<Row> {
  const v = z.record(z.string(), z.unknown()).parse(input);
  return transaction(async (db) => {
    const a = await getActor(db, actor.authId, actor.version);
    let target = a.profileId;
    if (action === "preferences") {
      const days = strings(v.available_days).map(Number);
      fail(
        days.length &&
          days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
        "Choose available weekdays 0–6.",
      );
      await run(
        db,
        "INSERT INTO growth_preferences(user_id,interests,skills,goals,roles,available_days,max_cost,max_minutes,campus_only,location,portfolio_public,leaderboard_opt_in) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET interests=excluded.interests,skills=excluded.skills,goals=excluded.goals,roles=excluded.roles,available_days=excluded.available_days,max_cost=excluded.max_cost,max_minutes=excluded.max_minutes,campus_only=excluded.campus_only,location=excluded.location,portfolio_public=excluded.portfolio_public,leaderboard_opt_in=excluded.leaderboard_opt_in",
        a.profileId,
        jsonList(v.interests),
        jsonList(v.skills),
        jsonList(v.goals),
        jsonList(v.roles),
        JSON.stringify(days),
        z.coerce
          .number()
          .int()
          .min(0)
          .max(100000)
          .parse(v.max_cost ?? 0),
        z.coerce
          .number()
          .int()
          .min(15)
          .max(10080)
          .parse(v.max_minutes ?? 240),
        +flag(v.campus_only),
        text.parse(v.location || ""),
        +flag(v.portfolio_public),
        +flag(v.leaderboard_opt_in),
      );
    } else if (action === "experience") {
      target = id();
      await run(
        db,
        "INSERT INTO growth_experiences(id,user_id,title,category_id,format,role,occurred_at,responsibilities,outcome,reflection,evidence_url,skills,source_key,achievement,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        target,
        a.profileId,
        title.parse(v.title),
        cat(v.category_id),
        title.parse(v.format || "Activity"),
        title.parse(v.role || "participant"),
        date(v.occurred_at),
        text.parse(v.responsibilities || ""),
        text.parse(v.outcome || ""),
        text.parse(v.reflection || ""),
        safeUrl(v.evidence_url),
        jsonList(v.skills),
        `manual:${target}`,
        +flag(v.achievement),
        now(),
      );
    } else if (action === "experience-sharing") {
      target = uuid.parse(v.id);
      const x = await get(
        db,
        "SELECT * FROM growth_experiences WHERE id=? AND user_id=?",
        target,
        a.profileId,
      );
      fail(x, "Experience not found.", 404);
      await run(
        db,
        "UPDATE growth_experiences SET shared=?,reflection=? WHERE id=?",
        +flag(v.shared),
        text.parse(v.reflection ?? x.reflection),
        target,
      );
    } else if (action === "verify") {
      await requireAdmin(db, a);
      target = uuid.parse(v.id);
      const x = await get(
        db,
        "SELECT * FROM growth_experiences WHERE id=?",
        target,
      );
      fail(
        x && x.user_id !== a.profileId && !x.is_demo,
        "This contribution cannot be verified by the current account.",
        403,
      );
      await run(
        db,
        "UPDATE growth_experiences SET verification=?,verifier_id=? WHERE id=?",
        flag(v.revoke) ? "self_reported" : "verified",
        flag(v.revoke) ? null : a.profileId,
        target,
      );
      await notify(
        db,
        String(x.user_id),
        "experience",
        "Experience verification updated",
        `${x.title}: ${flag(v.revoke) ? "returned to self-reported" : "verified after review"}.`,
      );
    } else if (action === "project") {
      target = v.id ? uuid.parse(v.id) : id();
      if (v.id) await growthAccess(db, a, "project", target, true);
      const eventId = v.event_id ? uuid.parse(v.event_id) : null;
      if (eventId) {
        const participant = await contextualMember(
          db,
          "event",
          eventId,
          a.profileId,
        );
        if (!participant) await growthAccess(db, a, "event", eventId, true);
      }
      const cover = text.parse(v.cover_url || "");
      if (cover) {
        const u = await get(
          db,
          "SELECT owner_id FROM uploads WHERE id=?",
          cover.split("/").pop(),
        );
        fail(
          /^\/api\/uploads\/[0-9a-f-]{36}$/.test(cover) &&
            u?.owner_id === a.authId,
          "Choose your own uploaded image.",
          403,
        );
      }
      if (!v.id) {
        await run(
          db,
          "INSERT INTO growth_projects(id,owner_id,event_id,college_id,title,description,category_id,skills,objectives,open_roles,repository_url,demo_url,cover_url,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          target,
          a.profileId,
          eventId,
          a.collegeId,
          title.parse(v.title),
          text.min(10).parse(v.description),
          cat(v.category_id),
          jsonList(v.skills),
          text.parse(v.objectives || ""),
          text.parse(v.open_roles || ""),
          safeUrl(v.repository_url),
          safeUrl(v.demo_url),
          cover,
          now(),
        );
        await run(
          db,
          "INSERT INTO growth_members(project_id,user_id,role) VALUES(?,?,'owner')",
          target,
          a.profileId,
        );
      } else
        await run(
          db,
          "UPDATE growth_projects SET title=?,description=?,objectives=?,open_roles=?,repository_url=?,demo_url=?,cover_url=?,outcomes=? WHERE id=?",
          title.parse(v.title),
          text.min(10).parse(v.description),
          text.parse(v.objectives || ""),
          text.parse(v.open_roles || ""),
          safeUrl(v.repository_url),
          safeUrl(v.demo_url),
          cover,
          text.parse(v.outcomes || ""),
          target,
        );
      await audit(db, a.profileId, "growth.project", "project", target);
      return { redirect: `/projects/${target}`, id: target };
    } else if (action === "project-status") {
      target = uuid.parse(v.id);
      const p = await growthAccess(db, a, "project", target, true);
      fail(
        p.owner_id === a.profileId,
        "Only the project owner can publish or change its lifecycle.",
        403,
      );
      const visibility = z
        .enum(["private", "campus", "public"])
        .parse(v.visibility);
      fail(
        visibility !== "campus" || a.collegeId,
        "Campus sharing requires a college.",
      );
      await run(
        db,
        "UPDATE growth_projects SET status=?,visibility=?,published=? WHERE id=?",
        z.enum(["active", "completed", "archived"]).parse(v.status),
        visibility,
        +flag(v.published),
        target,
      );
    } else if (action === "member") {
      target = uuid.parse(v.project_id);
      const p = await growthAccess(db, a, "project", target, true);
      fail(p.owner_id === a.profileId, "Project owner access required.", 403);
      const member = await get(
        db,
        "SELECT profile_id FROM auth_users WHERE email=? COLLATE NOCASE AND status='active'",
        z.email().parse(v.email),
      );
      fail(
        member && member.profile_id !== a.profileId,
        "Choose another active account.",
      );
      await realUser(db, String(member.profile_id));
      if (flag(v.remove))
        await run(
          db,
          "DELETE FROM growth_members WHERE project_id=? AND user_id=? AND role<>'owner'",
          target,
          member.profile_id,
        );
      else
        await run(
          db,
          "INSERT INTO growth_members(project_id,user_id,role) VALUES(?,?,?) ON CONFLICT(project_id,user_id) DO UPDATE SET role=excluded.role",
          target,
          member.profile_id,
          z.enum(["editor", "contributor"]).parse(v.role),
        );
    } else if (action === "project-item") {
      target = uuid.parse(v.project_id);
      const p = await growthAccess(db, a, "project", target);
      fail(
        p.membership && p.status === "active" && !p.is_demo,
        "Active project membership required.",
        403,
      );
      if (v.id) {
        const item = await get(
          db,
          "SELECT * FROM growth_project_items WHERE id=? AND project_id=?",
          uuid.parse(v.id),
          target,
        );
        fail(
          item &&
            (item.assignee_id === a.profileId ||
              item.author_id === a.profileId ||
              ["owner", "editor"].includes(p.membership)),
          "Task access required.",
          403,
        );
        await run(
          db,
          "UPDATE growth_project_items SET status=? WHERE id=?",
          z.enum(["todo", "done"]).parse(v.status),
          v.id,
        );
      } else {
        const assignee = v.assignee_id
          ? uuid.parse(v.assignee_id)
          : a.profileId;
        fail(
          await contextualMember(db, "project", target, assignee),
          "Assign work to a project member.",
        );
        await run(
          db,
          "INSERT INTO growth_project_items(id,project_id,author_id,assignee_id,kind,title,body,due_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
          id(),
          target,
          a.profileId,
          assignee,
          z.enum(["task", "milestone", "update"]).parse(v.kind),
          title.parse(v.title),
          text.parse(v.body || ""),
          v.due_at ? date(v.due_at) : null,
          now(),
        );
      }
    } else if (action === "contribution") {
      target = uuid.parse(v.project_id);
      const p = await growthAccess(db, a, "project", target, true);
      const userId = uuid.parse(v.user_id);
      fail(
        p.owner_id === a.profileId &&
          userId !== a.profileId &&
          p.status === "completed" &&
          (await contextualMember(db, "project", target, userId)),
        "Only an owner can verify another member's completed project contribution.",
        403,
      );
      const contribution = text.min(10).parse(v.contribution);
      await run(
        db,
        "UPDATE growth_members SET contribution=? WHERE project_id=? AND user_id=?",
        contribution,
        target,
        userId,
      );
      await run(
        db,
        "INSERT INTO growth_experiences(id,user_id,title,category_id,format,role,occurred_at,responsibilities,outcome,skills,project_id,source_key,verification,verifier_id,achievement,created_at) VALUES(?,?,?,?,'Project','contributor',?,?,?,?,?,?,'verified',?,1,?) ON CONFLICT(source_key) DO NOTHING",
        id(),
        userId,
        p.title,
        p.category_id,
        now(),
        contribution,
        p.outcomes,
        p.skills,
        target,
        `project:${target}:${userId}`,
        a.profileId,
        now(),
      );
    } else if (action === "opportunity") {
      target = id();
      const projectId = v.project_id ? uuid.parse(v.project_id) : null,
        orgId = v.organization_id ? uuid.parse(v.organization_id) : null;
      fail(
        projectId || orgId,
        "Choose an approved organization or your project.",
      );
      if (projectId) {
        const p = await growthAccess(db, a, "project", projectId, true);
        fail(
          p.owner_id === a.profileId && p.status === "active",
          "Active project owner required.",
          403,
        );
      }
      if (orgId) await requireOrganization(db, a, orgId, "events");
      const start = date(v.starts_at),
        end = date(v.ends_at),
        deadline = date(v.deadline);
      fail(
        epoch(end) > epoch(start) &&
          epoch(deadline) <= epoch(start) &&
          epoch(deadline) > Date.now(),
        "Check the opportunity dates and application deadline.",
      );
      await run(
        db,
        "INSERT INTO growth_opportunities(id,owner_id,organization_id,project_id,college_id,title,description,category_id,kind,role,skills,learning,department,min_year,location,starts_at,ends_at,deadline,capacity,minutes,cost,visibility,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        target,
        a.profileId,
        orgId,
        projectId,
        a.collegeId,
        title.parse(v.title),
        text.min(10).parse(v.description),
        cat(v.category_id),
        z
          .enum([
            "Social volunteering",
            "Event volunteering",
            "Project role",
            "Competition team",
            "Campus responsibility",
          ])
          .parse(v.kind),
        title.parse(v.role),
        jsonList(v.skills),
        text.parse(v.learning || ""),
        text.parse(v.department || ""),
        z.coerce
          .number()
          .int()
          .min(0)
          .max(6)
          .parse(v.min_year || 0),
        text.parse(v.location || ""),
        start,
        end,
        deadline,
        z.coerce.number().int().min(1).max(1000).parse(v.capacity),
        z.coerce
          .number()
          .int()
          .min(15)
          .max(10080)
          .parse(v.minutes || 120),
        z.coerce
          .number()
          .int()
          .min(0)
          .max(100000)
          .parse(v.cost || 0),
        z.enum(["public", "campus"]).parse(v.visibility || "public"),
        now(),
      );
      await audit(db, a.profileId, "growth.opportunity", "opportunity", target);
      return { redirect: `/opportunities/${target}`, id: target };
    } else if (action === "opportunity-status") {
      target = uuid.parse(v.id);
      await growthAccess(db, a, "opportunity", target, true);
      const status = z.enum(["open", "closed", "cancelled"]).parse(v.status);
      await run(
        db,
        "UPDATE growth_opportunities SET status=? WHERE id=?",
        status,
        target,
      );
    } else if (action === "apply") {
      target = uuid.parse(v.id);
      const o = await growthAccess(db, a, "opportunity", target);
      const profile = await get(
        db,
        "SELECT department,study_year FROM users WHERE id=?",
        a.profileId,
      );
      fail(
        o.owner_id !== a.profileId &&
          !o.is_demo &&
          o.status === "open" &&
          epoch(o.deadline) > Date.now(),
        "Applications are unavailable.",
      );
      fail(
        (!o.department || o.department === profile?.department) &&
          (!o.min_year || Number(profile?.study_year) >= o.min_year),
        "You do not meet this opportunity's eligibility requirements.",
        403,
      );
      const existing = await get(
        db,
        "SELECT status FROM growth_applications WHERE opportunity_id=? AND user_id=?",
        target,
        a.profileId,
      );
      fail(
        !existing || existing.status === "withdrawn",
        "An application already exists.",
        409,
      );
      await run(
        db,
        "INSERT INTO growth_applications(id,opportunity_id,user_id,status,created_at) VALUES(?,?,?,'applied',?) ON CONFLICT(opportunity_id,user_id) DO UPDATE SET status='applied',created_at=excluded.created_at",
        id(),
        target,
        a.profileId,
        now(),
      );
    } else if (action === "application") {
      target = uuid.parse(v.id);
      const application = await get(
        db,
        "SELECT * FROM growth_applications WHERE id=?",
        target,
      );
      fail(application, "Application not found.", 404);
      const o = await growthAccess(
        db,
        a,
        "opportunity",
        String(application.opportunity_id),
      );
      const status = z
        .enum(["accepted", "withdrawn", "completed"])
        .parse(v.status);
      if (status === "withdrawn")
        fail(
          application.user_id === a.profileId &&
            application.status !== "completed",
          "Only the applicant may withdraw an unfinished application.",
          403,
        );
      else {
        await growthAccess(db, a, "opportunity", String(o.id), true);
        fail(
          application.user_id !== a.profileId && o.status !== "cancelled",
          "This application cannot be verified.",
          403,
        );
      }
      if (status === "accepted") {
        fail(
          application.status === "applied" && epoch(o.ends_at) > Date.now(),
          "Only pending applications can be accepted before the activity ends.",
        );
        const count = await get(
          db,
          "SELECT COUNT(*) n FROM growth_applications WHERE opportunity_id=? AND status IN ('accepted','completed')",
          o.id,
        );
        fail(
          Number(count!.n) < Number(o.capacity),
          "All places are filled.",
          409,
        );
      }
      if (status === "completed") {
        fail(
          application.status === "accepted" && epoch(o.ends_at) <= Date.now(),
          "Verification follows the activity's end and requires an accepted application.",
        );
        const contribution = text.min(10).parse(v.contribution);
        await run(
          db,
          "INSERT INTO growth_experiences(id,user_id,title,category_id,format,role,occurred_at,responsibilities,outcome,skills,opportunity_id,source_key,verification,verifier_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'verified',?,?) ON CONFLICT(source_key) DO NOTHING",
          id(),
          application.user_id,
          o.title,
          o.category_id,
          o.kind,
          o.role,
          o.starts_at,
          contribution,
          o.learning,
          o.skills,
          o.id,
          `opportunity:${application.id}`,
          a.profileId,
          now(),
        );
        await run(
          db,
          "UPDATE growth_applications SET contribution=? WHERE id=?",
          contribution,
          target,
        );
      }
      await run(
        db,
        "UPDATE growth_applications SET status=? WHERE id=?",
        status,
        target,
      );
      if (status !== "withdrawn")
        await notify(
          db,
          String(application.user_id),
          "opportunity",
          status === "accepted"
            ? "A new commitment for your calendar"
            : "Your contribution has been verified",
          `${o.title}: ${status}. View Opportunities and your calendar for details.`,
        );
    } else if (action === "feedback") {
      const subject = uuid.parse(v.subject_id),
        type = z
          .enum(["event", "opportunity", "project"])
          .parse(v.context_type);
      target = uuid.parse(v.context_id);
      fail(subject !== a.profileId, "Self-reviews are not allowed.");
      await realUser(db, subject);
      fail(
        await contextualMember(db, type, target, subject),
        "The recipient must have a confirmed shared experience.",
        403,
      );
      let eligible = !!(await contextualMember(db, type, target, a.profileId));
      if (!eligible) {
        try {
          await growthAccess(db, a, type, target, true);
          eligible = true;
        } catch {}
      }
      fail(
        eligible,
        "Feedback requires a shared experience or organizer responsibility.",
        403,
      );
      await run(
        db,
        "INSERT INTO growth_feedback(id,subject_id,author_id,context_type,context_id,responsibility,contribution,collaboration,strengths,next_steps,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        id(),
        subject,
        a.profileId,
        type,
        target,
        text.min(3).parse(v.responsibility),
        text.min(3).parse(v.contribution),
        text.min(3).parse(v.collaboration),
        text.min(3).parse(v.strengths),
        text.min(3).parse(v.next_steps),
        now(),
      );
    } else if (action === "feedback-sharing") {
      target = uuid.parse(v.id);
      fail(
        await get(
          db,
          "SELECT id FROM growth_feedback WHERE id=? AND subject_id=?",
          target,
          a.profileId,
        ),
        "Feedback not found.",
        404,
      );
      await run(
        db,
        "UPDATE growth_feedback SET shared=? WHERE id=?",
        +flag(v.shared),
        target,
      );
    } else if (action === "report") {
      target = uuid.parse(v.id);
      const f = await get(
        db,
        "SELECT * FROM growth_feedback WHERE id=?",
        target,
      );
      fail(
        f &&
          (f.subject_id === a.profileId ||
            (f.shared &&
              (
                await get(
                  db,
                  "SELECT portfolio_public FROM growth_preferences WHERE user_id=?",
                  f.subject_id,
                )
              )?.portfolio_public)),
        "Feedback not found.",
        404,
      );
      await run(
        db,
        "INSERT INTO growth_reports(id,feedback_id,reporter_id,reason,created_at) VALUES(?,?,?,?,?)",
        id(),
        target,
        a.profileId,
        text.min(5).parse(v.reason),
        now(),
      );
    } else if (action === "moderate") {
      await requireAdmin(db, a);
      target = uuid.parse(v.id);
      const kind = z.enum(["feedback", "project"]).parse(v.kind);
      await run(
        db,
        `UPDATE ${kind === "feedback" ? "growth_feedback" : "growth_projects"} SET moderation=? WHERE id=?`,
        z.enum(["allowed", "blocked"]).parse(v.moderation),
        target,
      );
    } else if (action === "reaction") {
      target = uuid.parse(v.id);
      const kind = z.enum(["event", "opportunity", "project"]).parse(v.kind);
      await growthAccess(db, a, kind, target);
      await run(
        db,
        "INSERT INTO growth_reactions(user_id,kind,target_id,reaction,created_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,kind,target_id) DO UPDATE SET reaction=excluded.reaction,created_at=excluded.created_at",
        a.profileId,
        kind,
        target,
        z
          .enum([
            "interested",
            "save",
            "less",
            "experienced",
            "timing",
            "explore",
          ])
          .parse(v.reaction),
        now(),
      );
    } else if (action === "journey") {
      const path = text.parse(v.pathway_id);
      fail(
        pathways.some((p) => p.id === path),
        "Choose a pathway.",
      );
      await run(
        db,
        "INSERT INTO growth_journeys(user_id,pathway_id,status,started_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET pathway_id=excluded.pathway_id,status=excluded.status",
        a.profileId,
        path,
        z.enum(["active", "paused", "left"]).parse(v.status),
        now(),
      );
    } else fail(false, "Action not found.", 404);
    await audit(db, a.profileId, `growth.${action}`, "growth", target);
    return { id: target };
  });
}

export const pathways = [
  {
    id: "build",
    name: "Build something useful",
    categories: ["technology", "learning", "research"],
    steps: [
      "Explore a workshop",
      "Practise on a small project",
      "Contribute with a team",
      "Share your work",
    ],
  },
  {
    id: "serve",
    name: "Contribute to your community",
    categories: ["service", "crew", "leadership"],
    steps: [
      "Try a volunteer activity",
      "Return to a cause",
      "Take responsibility",
      "Support someone new",
    ],
  },
  {
    id: "play",
    name: "Find your sporting rhythm",
    categories: ["sports", "community"],
    steps: [
      "Try a practice session",
      "Join a team activity",
      "Build regular involvement",
      "Compete or support a fixture",
    ],
  },
  {
    id: "create",
    name: "Make and share",
    categories: ["creative", "performance", "culture"],
    steps: [
      "Explore a creative activity",
      "Make a personal piece",
      "Collaborate on a project",
      "Exhibit or perform",
    ],
  },
];
export const scoring = {
  attendance: 5,
  verified: 15,
  achievement: 5,
  perCategoryMonth: 50,
  perDay: 30,
};
export function experiencePoints(rows: Row[], month = "") {
  const days = new Map<string, number>(),
    groups = new Map<string, number>();
  let total = 0;
  for (const r of [...rows].sort(
    (a, b) =>
      a.occurred_at.localeCompare(b.occurred_at) || a.id.localeCompare(b.id),
  )) {
    if (
      r.verification === "self_reported" ||
      !r.verifier_id ||
      r.verifier_id === r.user_id
    )
      continue;
    const d = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Kolkata",
      }).format(new Date(epoch(r.occurred_at))),
      group = `${d.slice(0, 7)}:${r.category_id}`;
    if (month && !d.startsWith(month)) continue;
    const points = Math.max(
      0,
      Math.min(
        r.verification === "attendance"
          ? scoring.attendance
          : scoring.verified + (r.achievement ? scoring.achievement : 0),
        scoring.perDay - (days.get(d) || 0),
        scoring.perCategoryMonth - (groups.get(group) || 0),
      ),
    );
    days.set(d, (days.get(d) || 0) + points);
    groups.set(group, (groups.get(group) || 0) + points);
    total += points;
  }
  return total;
}
export async function leaderboards(
  actor: Actor,
  campus = false,
  monthly = true,
  demo = false,
) {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    if (campus && !actor.collegeId) return [];
    const users = await all(
      db,
      `SELECT u.id,u.display_name,c.name college FROM users u JOIN growth_preferences p ON p.user_id=u.id LEFT JOIN colleges c ON c.id=u.college_id WHERE p.leaderboard_opt_in=1 AND u.is_demo=? ${campus ? "AND u.college_id=?" : ""} ORDER BY u.id LIMIT 1000`,
      ...(campus ? [demo ? 1 : 0, actor.collegeId] : [demo ? 1 : 0]),
    );
    const month = monthly
      ? new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
        }).format(new Date())
      : "";
    const experiences = await all(
      db,
      "SELECT x.* FROM growth_experiences x JOIN growth_preferences p ON p.user_id=x.user_id WHERE p.leaderboard_opt_in=1 AND x.is_demo=? AND x.verification<>'self_reported' ORDER BY x.occurred_at LIMIT 20000",
      demo ? 1 : 0,
    );
    return users
      .map(
        (u): Row => ({
          ...u,
          points: experiencePoints(
            experiences.filter((x) => x.user_id === u.id),
            month,
          ),
        }),
      )
      .sort(
        (a, b) =>
          b.points - a.points || a.display_name.localeCompare(b.display_name),
      )
      .slice(0, 100);
  });
}
