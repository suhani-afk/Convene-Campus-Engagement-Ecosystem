import { read } from "./sqlite";
import { getActor, type Actor } from "./authorization";
import { growthPreferences, strings, pathways, type Row } from "./growth";
import { categoryId } from "./categories";
import { epoch } from "./time";

export const weights = {
  interest: 30,
  skill: 20,
  goal: 15,
  history: 10,
  role: 8,
  campus: 5,
  exploration: 4,
  interested: 8,
  journey: 12,
};
export async function calendarData(actor: Actor): Promise<Row[]> {
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const events = await db
      .prepare(
        "SELECT e.id,e.title,e.starts_at start,e.ends_at finish,'event' kind FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.user_id=? AND r.status='confirmed' AND e.status<>'cancelled' ORDER BY e.starts_at DESC LIMIT 250",
      )
      .all(actor.profileId);
    const shifts = await db
      .prepare(
        "SELECT o.id,o.title,o.starts_at start,o.ends_at finish,'shift' kind FROM growth_applications a JOIN growth_opportunities o ON o.id=a.opportunity_id WHERE a.user_id=? AND a.status IN ('accepted','completed') AND o.status<>'cancelled' LIMIT 150",
      )
      .all(actor.profileId);
    const milestones = await db
      .prepare(
        "SELECT i.id,i.project_id,i.title,i.due_at start,i.due_at finish,'milestone' kind FROM growth_project_items i JOIN growth_members m ON m.project_id=i.project_id JOIN growth_projects p ON p.id=i.project_id WHERE m.user_id=? AND i.due_at IS NOT NULL AND i.status<>'done' AND p.status='active' LIMIT 150",
      )
      .all(actor.profileId);
    const saved = await db
      .prepare(
        "SELECT r.kind,r.target_id FROM growth_reactions r WHERE r.user_id=? AND r.reaction='save' LIMIT 150",
      )
      .all(actor.profileId);
    const deadlines: Row[] = [];
    for (const s of saved) {
      if (s.kind === "opportunity") {
        const o = await db
          .prepare(
            "SELECT id,title,deadline start,deadline finish,'deadline' kind FROM growth_opportunities WHERE id=? AND status='open' AND (visibility='public' OR college_id=?)",
          )
          .get(s.target_id, actor.collegeId || "");
        if (o) deadlines.push(o);
      } else if (s.kind === "event") {
        const e = await db
          .prepare(
            "SELECT e.id,e.title,e.starts_at start,e.ends_at finish,'saved' kind FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN event_settings s ON s.event_id=e.id WHERE e.id=? AND e.status='published' AND o.is_approved=1 AND COALESCE(s.moderation,'allowed')='allowed' AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?)",
          )
          .get(s.target_id, actor.collegeId || "");
        if (e && !events.some((x) => x.id === e.id)) deadlines.push(e);
      }
    }
    const rows: Row[] = [...events, ...shifts, ...milestones, ...deadlines].map(
      (r) => ({
        ...r,
        start: new Date(epoch(String(r.start))).toISOString(),
        finish: new Date(epoch(String(r.finish))).toISOString(),
        href:
          r.kind === "milestone"
            ? `/projects/${r.project_id}`
            : r.kind === "event" || r.kind === "saved"
              ? `/events/${r.id}`
              : `/opportunities/${r.id}`,
      }),
    );
    return rows
      .map(
        (r): Row => ({
          ...r,
          conflict:
            !["deadline", "milestone"].includes(r.kind) &&
            rows.some(
              (other) =>
                other !== r &&
                !["deadline", "milestone"].includes(other.kind) &&
                epoch(other.start) < epoch(r.finish) &&
                epoch(other.finish) > epoch(r.start),
            ),
        }),
      )
      .sort((a, b) => a.start.localeCompare(b.start));
  });
}
export function calendarIcs(rows: Row[]) {
  const escape = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
  const stamp = (s: string) =>
    new Date(epoch(s))
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Convene//Private Calendar//EN",
    "CALSCALE:GREGORIAN",
    ...rows.flatMap((r) => [
      "BEGIN:VEVENT",
      `UID:${r.kind}-${r.id}@convene`,
      `DTSTAMP:${stamp(new Date().toISOString())}`,
      `DTSTART:${stamp(r.start)}`,
      `DTEND:${stamp(epoch(r.finish) > epoch(r.start) ? r.finish : new Date(epoch(r.start) + 60000).toISOString())}`,
      `SUMMARY:${escape(String(r.title))}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export async function recommendations(actor: Actor) {
  const [preferences, commitments] = await Promise.all([
    growthPreferences(actor),
    calendarData(actor),
  ]);
  return read(async (db) => {
    await getActor(db, actor.authId, actor.version);
    const profile = await db
      .prepare("SELECT department,study_year FROM users WHERE id=?")
      .get(actor.profileId);
    const journey = await db
      .prepare("SELECT pathway_id,status FROM growth_journeys WHERE user_id=?")
      .get(actor.profileId);
    const pathway =
      journey?.status === "active"
        ? pathways.find((p) => p.id === journey.pathway_id)
        : undefined;
    const history = await db
      .prepare(
        "SELECT category_id FROM growth_experiences WHERE user_id=? AND verification<>'self_reported' ORDER BY occurred_at DESC LIMIT 100",
      )
      .all(actor.profileId);
    const reactions = await db
      .prepare(
        "SELECT kind,target_id,reaction FROM growth_reactions WHERE user_id=? LIMIT 1000",
      )
      .all(actor.profileId);
    const events = await db
      .prepare(
        "SELECT e.*,o.is_demo,o.college_id,v.location,COALESCE(m.category_id,e.category) category_id,COALESCE(m.skills,'[]') skills,COALESCE(m.cost,0) cost,COALESCE(m.minutes,120) minutes,COALESCE(s.department,'') department,COALESCE(s.min_year,0) min_year,'event' kind,'participant' role,(SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.status='confirmed') filled FROM events e JOIN organizations o ON o.id=e.organization_id LEFT JOIN venues v ON v.id=e.venue_id LEFT JOIN event_settings s ON s.event_id=e.id LEFT JOIN growth_event_meta m ON m.event_id=e.id WHERE e.status='published' AND o.is_approved=1 AND COALESCE(s.moderation,'allowed')='allowed' AND (COALESCE(s.visibility,'public')='public' OR o.college_id=?) ORDER BY e.starts_at DESC LIMIT 200",
      )
      .all(actor.collegeId || "");
    const opportunities = await db
      .prepare(
        "SELECT o.*,'opportunity' kind,(SELECT COUNT(*) FROM growth_applications a WHERE a.opportunity_id=o.id AND a.status IN ('accepted','completed')) filled FROM growth_opportunities o WHERE o.status='open' AND (o.visibility='public' OR o.college_id=?) ORDER BY o.starts_at DESC LIMIT 150",
      )
      .all(actor.collegeId || "");
    const projects = await db
      .prepare(
        "SELECT p.*,'project' kind,'contributor' role,0 cost,60 minutes,0 min_year,'' department FROM growth_projects p WHERE p.published=1 AND p.moderation='allowed' AND p.status='active' AND p.open_roles<>'' AND (p.visibility='public' OR (p.visibility='campus' AND p.college_id=?)) ORDER BY p.created_at DESC LIMIT 100",
      )
      .all(actor.collegeId || "");
    const registrations = await db
      .prepare(
        "SELECT event_id FROM registrations WHERE user_id=? AND status='confirmed'",
      )
      .all(actor.profileId);
    const applications = await db
      .prepare(
        "SELECT opportunity_id FROM growth_applications WHERE user_id=? AND status<>'withdrawn'",
      )
      .all(actor.profileId);
    const memberships = await db
      .prepare("SELECT project_id FROM growth_members WHERE user_id=?")
      .all(actor.profileId);
    const interests = strings(preferences.interests).map(categoryId),
      desired = strings(preferences.skills).map((x) => x.toLowerCase()),
      goals = strings(preferences.goals).map((x) => x.toLowerCase()),
      roles = strings(preferences.roles).map((x) => x.toLowerCase()),
      days = strings(preferences.available_days).map(Number);
    const cards: Row[] = [];
    for (const candidate of [...events, ...opportunities, ...projects]) {
      const c: Row = candidate,
        key = categoryId(c.category_id),
        reaction = reactions.find(
          (r) => r.kind === c.kind && r.target_id === c.id,
        )?.reaction;
      if (
        ["less", "experienced", "timing", "explore"].includes(String(reaction))
      )
        continue;
      if (
        c.owner_id === actor.profileId ||
        (c.kind === "event" &&
          registrations.some((r) => r.event_id === c.id)) ||
        (c.kind === "opportunity" &&
          applications.some((r) => r.opportunity_id === c.id)) ||
        (c.kind === "project" && memberships.some((r) => r.project_id === c.id))
      )
        continue;
      if (
        c.kind !== "project" &&
        (epoch(c.registration_closes_at || c.deadline) <= Date.now() ||
          epoch(c.ends_at) <= Date.now() ||
          Number(c.filled) >= Number(c.capacity) ||
          (c.kind === "event" && epoch(c.registration_opens_at) > Date.now()))
      )
        continue;
      if (
        (c.department && c.department !== profile?.department) ||
        (c.min_year && Number(profile?.study_year || 0) < c.min_year) ||
        Number(c.cost) > Number(preferences.max_cost) ||
        Number(c.minutes) > Number(preferences.max_minutes) ||
        (preferences.campus_only && c.college_id !== actor.collegeId)
      )
        continue;
      if (
        preferences.location &&
        !String(c.location || "")
          .toLowerCase()
          .includes(String(preferences.location).toLowerCase())
      )
        continue;
      if (c.starts_at) {
        const weekday = [
          "Sun",
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat",
        ].indexOf(
          new Intl.DateTimeFormat("en-US", {
            timeZone: "Asia/Kolkata",
            weekday: "short",
          }).format(new Date(epoch(c.starts_at))),
        );
        if (
          !days.includes(weekday) ||
          commitments.some(
            (r) =>
              !["deadline", "milestone"].includes(r.kind) &&
              epoch(r.start) < epoch(c.ends_at) &&
              epoch(r.finish) > epoch(c.starts_at),
          )
        )
          continue;
      }
      let score = 0;
      const reasons: string[] = [],
        candidateSkills = strings(c.skills).map((x) => x.toLowerCase()),
        searchable =
          `${c.title} ${c.description} ${c.objectives || ""} ${c.learning || ""}`.toLowerCase();
      if (pathway?.categories.includes(key)) {
        score += weights.journey;
        reasons.push(`A possible next step for ${pathway.name.toLowerCase()}`);
      }
      if (interests.includes(key)) {
        score += weights.interest;
        reasons.push("Matches an interest you chose");
      }
      const skill = desired.find(
        (s) => candidateSkills.includes(s) || searchable.includes(s),
      );
      if (skill) {
        score += weights.skill;
        reasons.push(`A chance to practise ${skill}`);
      }
      const goal = goals.find((s) => s.length >= 3 && searchable.includes(s));
      if (goal) {
        score += weights.goal;
        reasons.push(`Connects to your goal: ${goal}`);
      }
      if (history.some((x) => x.category_id === key)) {
        score += weights.history;
        reasons.push("Builds on your confirmed experience");
      } else {
        score += weights.exploration;
        reasons.push("Explore a new area at your own pace");
      }
      if (roles.includes(String(c.role).toLowerCase())) {
        score += weights.role;
        reasons.push(`Offers your preferred ${c.role} role`);
      }
      if (actor.collegeId && c.college_id === actor.collegeId) {
        score += weights.campus;
        reasons.push("At your campus");
      }
      if (["save", "interested"].includes(String(reaction)))
        score += weights.interested;
      cards.push({
        id: c.id,
        title: c.title,
        kind: c.kind,
        category_id: key,
        role: c.role,
        starts_at: c.starts_at || null,
        minutes: c.minutes,
        cost: c.cost,
        skills: strings(c.skills),
        is_demo: c.is_demo || 0,
        score,
        reasons,
        href: `/${c.kind === "event" ? "events" : c.kind === "project" ? "projects" : "opportunities"}/${c.id}`,
      });
    }
    const ranked = cards.sort(
      (a, b) => b.score - a.score || a.id.localeCompare(b.id),
    );
    const selected = ranked.slice(0, 8),
      novel = ranked.find(
        (c) =>
          !interests.includes(c.category_id) &&
          !selected.some((s) => s.id === c.id),
      );
    if (novel) selected.push(novel);
    return {
      cards: selected,
      preferences,
      coldStart: !interests.length && !desired.length,
      candidatesConsidered: cards.length,
    };
  });
}
