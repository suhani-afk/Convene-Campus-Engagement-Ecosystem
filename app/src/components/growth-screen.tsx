import { JourneyDashboard } from "./journey-dashboard";
import { PassportBook } from "./passport-book";
import Link from "next/link";
import { pageActor } from "@/lib/session";
import { read } from "@/lib/sqlite";
import {
  passport,
  groveData,
  feedbackContexts,
  growthPreferences,
  growthList,
  pathways,
  strings,
  leaderboards,
  scoring,
  type Row,
} from "@/lib/growth";
import { recommendations, calendarData } from "@/lib/recommendations";
import { categories, categoryLabel } from "@/lib/categories";
import { dateLabel, timeLabel } from "@/lib/time";
import { userOrganizations } from "@/lib/queries";
import { PageHeading, Badge } from "./ui";
import { PrintTicket as PrintButton } from "./actions";
import { FeedbackForm } from "./growth-detail";
import {
  GrowthNav,
  growthLinks,
  Field,
  CategoryField,
  Check,
  GrowthForm,
  GrowthAction,
  ExperienceCard,
  Grove,
  ActivityCards,
} from "./growth-ui";

export async function GrowthScreen({
  section,
  params = {},
}: {
  section: string;
  params?: Record<string, string | undefined>;
}) {
  const actor = await pageActor(),
    href = `/${section}`,
    p = await growthPreferences(actor),
    page = Math.max(1, Number(params.page) || 1);
  let content: React.ReactNode;
  if (section === "passport" || section === "grove") {
    const pageSize = section === "passport" ? 500 : 30,
      data = await passport(actor, page, pageSize),
      grove = section === "grove" ? await groveData(actor) : undefined,
      contexts = section === "passport" ? await feedbackContexts(actor) : [],
      profile =
        section === "passport"
          ? await read((db) =>
              db
                .prepare(
                  "SELECT u.display_name,u.created_at,COALESCE(c.name,'') campus FROM users u LEFT JOIN colleges c ON c.id=u.college_id WHERE u.id=?",
                )
                .get(actor.profileId),
            )
          : undefined;
    content = (
      <>
        {section === "grove" && (
          <Grove
            experiences={grove!.samples}
            counts={grove!.counts}
            interests={strings(p.interests)}
          />
        )}
        {section === "passport" && profile && (
          <PassportBook
            experiences={data.experiences}
            total={data.total}
            profile={
              profile as {
                display_name: string;
                campus: string;
                created_at: string;
              }
            }
          />
        )}
        {section === "grove" && (
          <div className="row-between">
            <p>
              {data.total} experiences ·{" "}
              {section === "grove"
                ? "All confirmed experiences support your branches; select a category marker to inspect its records."
                : "Your contributions, reflections and learning over time."}
            </p>
            <PrintButton label="Print passport" />
          </div>
        )}
        {section === "passport" && (
          <details className="panel">
            <summary>Add an experience outside Convene</summary>
            <GrowthForm
              action="experience"
              label="Add self-reported experience"
            >
              <div className="form-grid">
                <Field
                  name="title"
                  label="Experience title"
                  required
                  max={160}
                />
                <CategoryField />
                <Field
                  name="format"
                  label="Activity format"
                  value="Workshop"
                  required
                />
                <Field
                  name="role"
                  label="Your role"
                  value="participant"
                  required
                />
                <Field
                  name="occurred_at"
                  label="Experience date"
                  type="datetime-local"
                  required
                />
                <Field
                  name="skills"
                  label="Skills explored (comma separated)"
                />
              </div>
              <Field name="responsibilities" label="What did you do?" area />
              <Field name="outcome" label="Outcome" area />
              <Field name="reflection" label="What did you learn?" area />
              <Field
                name="evidence_url"
                label="Supporting link (optional)"
                type="url"
              />
              <Check
                name="achievement"
                label="This experience includes an achievement"
              />
              <p className="small muted">
                External experiences start self-reported. Verification requires
                a trusted reviewer; recording attendance does not certify skill
                mastery.
              </p>
            </GrowthForm>
          </details>
        )}
        {section === "grove" && (
          <div className="growth-stack">
            {data.experiences.map((x) => (
              <ExperienceCard key={x.id} entry={x} editable />
            ))}
          </div>
        )}
        {!data.total && (
          <div className="empty-state">
            <h2>Your story starts here</h2>
            <p>
              Add a reflection or take part in an activity. Confirmed
              participation will appear automatically.
            </p>
            <Link href="/recommendations" className="btn">
              Find your next experience
            </Link>
          </div>
        )}
        <div className="row-between">
          {page > 1 && (
            <Link href={`${href}?page=${page - 1}`}>Previous experiences</Link>
          )}
          {page * pageSize < data.total && (
            <Link href={`${href}?page=${page + 1}`}>More experiences →</Link>
          )}
        </div>
        {section === "passport" && (
          <details className="panel passport-feedback">
            <summary>Feedback from your community</summary>
            {contexts.map((c) => (
              <details key={c.id}>
                <summary>Give feedback after {c.title}</summary>
                <FeedbackForm
                  type="event"
                  id={c.id}
                  people={c.people}
                  current={actor.profileId}
                />
              </details>
            ))}
            {data.feedback.length === 0 && (
              <p className="muted">
                Feedback appears after a verified shared experience.
              </p>
            )}
            {data.feedback.map((f) => (
              <article key={f.id} className="growth-feedback">
                <h3>{f.author}</h3>
                <p>{f.contribution}</p>
                <p>
                  <strong>Collaboration:</strong> {f.collaboration}
                </p>
                <p>
                  <strong>Strengths:</strong> {f.strengths}
                </p>
                <p>
                  <strong>Next steps:</strong> {f.next_steps}
                </p>
                <GrowthForm action="feedback-sharing" initial={{ id: f.id }}>
                  <Check
                    name="shared"
                    label="Include in my public portfolio"
                    checked={!!f.shared}
                  />
                </GrowthForm>
                <details>
                  <summary>Report feedback</summary>
                  <GrowthForm
                    action="report"
                    initial={{ id: f.id }}
                    label="Send report"
                  >
                    <Field
                      name="reason"
                      label="Reason for report"
                      required
                      area
                    />
                  </GrowthForm>
                </details>
              </article>
            ))}
          </details>
        )}
      </>
    );
  } else if (section === "recommendations") {
    const result = await recommendations(actor);
    content = (
      <>
        {result.coldStart && (
          <div className="notice">
            Choose a few interests and goals in{" "}
            <Link href="/journey#preferences">your journey settings</Link> to
            make these suggestions more personal.
          </div>
        )}
        <p className="muted">
          Suggestions consider eligibility, availability, cost, capacity and
          your chosen interests. You stay in control of the direction.
        </p>
        <div className="growth-grid">
          {result.cards.map((c) => (
            <article key={`${c.kind}:${c.id}`} className="panel">
              <div className="row-between">
                <Badge>{categoryLabel(c.category_id)}</Badge>
              </div>
              <h2>
                <Link href={c.href}>{c.title}</Link>
              </h2>
              <p>
                {c.role} · {c.minutes} minutes ·{" "}
                {Number(c.cost) === 0 ? "Free" : `₹${c.cost}`}
              </p>
              {c.starts_at && (
                <p className="small muted">{dateLabel(c.starts_at)}</p>
              )}
              <ul>
                {c.reasons.map((r: string) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <div className="growth-tags">
                {c.skills.map((s: string) => (
                  <Badge key={s}>{s}</Badge>
                ))}
              </div>
              <Link className="text-link" href={c.href}>
                Explore this opportunity →
              </Link>
              <details>
                <summary>How does this suggestion feel?</summary>
                <div className="growth-actions">
                  {[
                    ["interested", "Interested"],
                    ["save", "Save"],
                    ["less", "Show less"],
                    ["experienced", "Already experienced"],
                    ["timing", "Timing doesn't work"],
                    ["explore", "Explore something different"],
                  ].map(([reaction, label]) => (
                    <GrowthAction
                      key={reaction}
                      action="reaction"
                      data={{ id: c.id, kind: c.kind, reaction }}
                    >
                      {label}
                    </GrowthAction>
                  ))}
                </div>
              </details>
            </article>
          ))}
        </div>
        {!result.cards.length && (
          <div className="empty-state">
            <h2>No suitable opportunities right now</h2>
            <p>
              Try adjusting your availability or preferences. You can also start
              a project of your own.
            </p>
          </div>
        )}
      </>
    );
  } else if (["opportunities", "projects", "showcase"].includes(section)) {
    const rows = await growthList(
        actor,
        section as "opportunities" | "projects" | "showcase",
        page,
        params.q,
      ),
      owned = await growthList(actor, "projects"),
      attended = await read((db) =>
        db
          .prepare(
            "SELECT DISTINCT e.id,e.title,e.starts_at FROM events e JOIN registrations r ON r.event_id=e.id JOIN tickets t ON t.registration_id=r.id JOIN attendance a ON a.ticket_id=t.id WHERE r.user_id=? ORDER BY e.starts_at DESC LIMIT 100",
          )
          .all(actor.profileId),
      ),
      organizations =
        section === "opportunities"
          ? (await userOrganizations(actor)).filter(
              (o) => o.is_approved && o.permissions.includes("events"),
            )
          : [];
    content = (
      <>
        <form className="growth-search" method="get">
          <label className="field">
            Search {section}
            <input name="q" defaultValue={params.q || ""} maxLength={100} />
          </label>
          <button className="btn secondary">Search</button>
        </form>
        {section !== "showcase" && (
          <details className="panel">
            <summary>
              {section === "projects"
                ? "Start a project"
                : "Offer an opportunity"}
            </summary>
            <GrowthForm
              action={section === "projects" ? "project" : "opportunity"}
              label={
                section === "projects"
                  ? "Create project"
                  : "Publish opportunity"
              }
            >
              <div className="form-grid">
                <Field name="title" label="Title" required max={160} />
                <CategoryField />
                <Field name="skills" label="Skills (comma separated)" />
                {section === "projects" ? (
                  <Field
                    name="event_id"
                    label="Continue an event (optional)"
                    options={[
                      ["", "Independent project"],
                      ...attended.map(
                        (e) =>
                          [String(e.id), String(e.title)] as [string, string],
                      ),
                    ]}
                  />
                ) : (
                  <>
                    <Field
                      name="project_id"
                      label="Your project (or choose an organization)"
                      options={[
                        ["", "Choose project"],
                        ...owned
                          .filter((o) => o.owner_id === actor.profileId)
                          .map(
                            (o) =>
                              [String(o.id), String(o.title)] as [
                                string,
                                string,
                              ],
                          ),
                      ]}
                    />
                    <Field
                      name="organization_id"
                      label="Your approved organization"
                      options={[
                        ["", "Choose organization"],
                        ...organizations.map(
                          (o) =>
                            [String(o.id), String(o.name)] as [string, string],
                        ),
                      ]}
                    />
                    <Field
                      name="kind"
                      label="Opportunity format"
                      value="Social volunteering"
                      options={[
                        "Social volunteering",
                        "Event volunteering",
                        "Project role",
                        "Competition team",
                        "Campus responsibility",
                      ].map((s) => [s, s])}
                    />
                    <Field
                      name="role"
                      label="Contribution role"
                      value="volunteer"
                      required
                    />
                    <Field
                      name="starts_at"
                      label="Starts at (IST)"
                      type="datetime-local"
                      required
                    />
                    <Field
                      name="ends_at"
                      label="Ends at (IST)"
                      type="datetime-local"
                      required
                    />
                    <Field
                      name="deadline"
                      label="Apply by (IST)"
                      type="datetime-local"
                      required
                    />
                    <Field
                      name="capacity"
                      label="Available places"
                      type="number"
                      value="5"
                      required
                    />
                    <Field
                      name="minutes"
                      label="Commitment in minutes"
                      type="number"
                      value="120"
                    />
                    <Field
                      name="cost"
                      label="Cost (INR)"
                      type="number"
                      value="0"
                    />
                    <Field name="location" label="Location" />
                    <Field
                      name="department"
                      label="Eligible department (blank for all)"
                    />
                    <Field
                      name="min_year"
                      label="Minimum study year (0 for all)"
                      type="number"
                      value="0"
                    />
                    <Field
                      name="visibility"
                      label="Visibility"
                      value="public"
                      options={[
                        ["public", "Public"],
                        ["campus", "Campus"],
                      ]}
                    />
                  </>
                )}
              </div>
              <Field
                name="description"
                label="Description and responsibilities"
                required
                area
              />
              {section === "projects" ? (
                <>
                  <Field name="objectives" label="Objectives" area />
                  <Field name="open_roles" label="Open contribution roles" />
                  <Field
                    name="repository_url"
                    label="Repository link"
                    type="url"
                  />
                  <Field name="demo_url" label="Preview link" type="url" />
                </>
              ) : (
                <Field name="learning" label="Potential learning" area />
              )}
            </GrowthForm>
          </details>
        )}
        <ActivityCards
          rows={rows}
          type={section === "opportunities" ? "opportunity" : "project"}
        />
        {!rows.length && (
          <div className="empty-state">
            <h2>A space for your next contribution</h2>
            <p>
              {section === "showcase"
                ? "Published projects will appear here with their teams and outcomes."
                : "Create an opportunity or project to get started."}
            </p>
          </div>
        )}
        <div className="row-between">
          {page > 1 && (
            <Link
              href={`${href}?page=${page - 1}&q=${encodeURIComponent(params.q || "")}`}
            >
              Previous
            </Link>
          )}
          {rows.length === 24 && (
            <Link
              href={`${href}?page=${page + 1}&q=${encodeURIComponent(params.q || "")}`}
            >
              More →
            </Link>
          )}
        </div>
      </>
    );
  } else if (section === "leaderboards") {
    const campus = params.scope === "campus",
      monthly = params.period !== "all",
      demo = params.demo === "1",
      rows = await leaderboards(actor, campus, monthly, demo);
    content = (
      <>
        <form className="growth-filter">
          <Field
            name="scope"
            label="Community"
            value={campus ? "campus" : "overall"}
            options={[
              ["overall", "Overall"],
              ["campus", "My campus"],
            ]}
          />
          <Field
            name="period"
            label="Period"
            value={monthly ? "month" : "all"}
            options={[
              ["month", "This month"],
              ["all", "All time"],
            ]}
          />
          <button className="btn secondary">Apply filters</button>
        </form>
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Position</th>
                <th>Member</th>
                <th>Campus</th>
                <th>Contribution points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td>
                  <td>{r.display_name}</td>
                  <td>{r.college}</td>
                  <td>{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p>
              No opted-in members in this view. Joining is optional in your
              journey settings.
            </p>
          )}
        </div>
        <details className="panel">
          <summary>How contribution points work</summary>
          <p>
            Confirmed attendance: {scoring.attendance} points. Verified
            contribution: {scoring.verified}. Verified achievement:{" "}
            {scoring.achievement} extra. Capped at {scoring.perDay} per day and{" "}
            {scoring.perCategoryMonth} per area per month. Self-reported entries
            receive no points.
          </p>
          <p>
            Points are derived from distinct source experiences. Revoked
            verification removes its points. Administrative changes are audited.
          </p>
        </details>
      </>
    );
  } else if (section === "calendar") {
    const rows = await calendarData(actor),
      month = /^(?:20\d{2})-(?:0[1-9]|1[0-2])$/.test(params.month || "")
        ? params.month!
        : new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
          }).format(new Date()),
      type = params.kind || "all",
      monthRows = rows.filter(
        (r) =>
          new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" })
            .format(new Date(r.start))
            .startsWith(month) &&
          (type === "all" || type === r.kind),
      );
    const first = new Date(`${month}-01T00:00:00Z`),
      beginning = new Date(
        first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400000,
      );
    content = (
      <>
        <div className="row-between">
          <form className="growth-filter">
            <Field name="month" label="Month" type="month" value={month} />
            <Field
              name="kind"
              label="Activities"
              value={type}
              options={[
                ["all", "All"],
                ["event", "Registered events"],
                ["shift", "Volunteer shifts"],
                ["deadline", "Application deadlines"],
                ["milestone", "Project milestones"],
                ["saved", "Saved events"],
              ]}
            />
            <button className="btn secondary">Show</button>
          </form>
          <a className="btn secondary" href="/api/growth/calendar.ics">
            Export private calendar
          </a>
        </div>
        <p className="small muted">
          Times shown in Asia/Kolkata. Calendar exports contain your private
          commitments.
        </p>
        <div className="calendar-scroll">
          <div className="growth-calendar" aria-label={`Calendar for ${month}`}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <strong key={d}>{d}</strong>
            ))}
            {Array.from({ length: 42 }, (_, i) => {
              const day = new Date(beginning.getTime() + i * 86400000)
                  .toISOString()
                  .slice(0, 10),
                items = monthRows.filter(
                  (r) =>
                    new Intl.DateTimeFormat("sv-SE", {
                      timeZone: "Asia/Kolkata",
                    }).format(new Date(r.start)) === day,
                );
              return (
                <div
                  key={day}
                  className={`calendar-day ${day.startsWith(month) ? "" : "muted"}`}
                >
                  <time dateTime={day}>{Number(day.slice(-2))}</time>
                  {items.map((r) => (
                    <Link
                      key={`${r.kind}:${r.id}`}
                      href={r.href}
                      className={r.conflict ? "calendar-conflict" : ""}
                    >
                      {r.title}
                      {r.conflict ? " · overlaps" : ""}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <section className="panel">
          <h2>Agenda</h2>
          {monthRows.map((r) => (
            <div className="list-row" key={`${r.kind}:${r.id}`}>
              <div>
                <Link href={r.href}>{r.title}</Link>
                <p className="small muted">
                  {dateLabel(r.start)} · {timeLabel(r.start)} · {r.kind}
                </p>
              </div>
              {r.conflict && <Badge>Schedule overlap</Badge>}
            </div>
          ))}
          {!monthRows.length && (
            <p className="muted">No commitments in this view.</p>
          )}
        </section>
      </>
    );
  } else {
    const data = await passport(actor),
      grove = await groveData(actor),
      journey = await read((db) =>
        db
          .prepare("SELECT * FROM growth_journeys WHERE user_id=?")
          .get(actor.profileId),
      );
    content = (
      <>
        <JourneyDashboard
          experiences={data.experiences}
          samples={grove.samples}
          counts={grove.counts}
          preferences={p}
          paths={pathways}
          journey={journey || undefined}
          suggestions={(await recommendations(actor)).cards}
          total={data.total}
        />
        {actor.roles.includes("admin") && <AdminGrowth />}
      </>
    );
  }
  return (
    <>
      <PageHeading
        eyebrow="YOUR LIFE BEYOND ACADEMICS"
        title={growthLinks.find((x) => x[0] === href)?.[1] || "Your journey"}
      />
      <GrowthNav active={href} />
      <div className="growth-stack">{content}</div>
    </>
  );
}

async function AdminGrowth() {
  // This component is rendered only after pageActor's current DB-backed admin check.
  const pending = await read((db) =>
      db
        .prepare(
          "SELECT x.id,x.title,x.responsibilities,x.outcome,x.evidence_url,x.verification,u.display_name FROM growth_experiences x JOIN users u ON u.id=x.user_id WHERE x.is_demo=0 ORDER BY x.created_at DESC LIMIT 50",
        )
        .all(),
    ),
    reports = await read((db) =>
      db
        .prepare(
          "SELECT r.reason,f.id,f.contribution,f.moderation FROM growth_reports r JOIN growth_feedback f ON f.id=r.feedback_id ORDER BY r.created_at DESC LIMIT 50",
        )
        .all(),
    );
  return (
    <details className="panel">
      <summary>Administrator review</summary>
      <h3>Experience verification</h3>
      {pending.map((x) => (
        <div className="list-row" key={x.id}>
          <div>
            <p>
              {x.display_name} · {x.title}
            </p>
            <p>{x.responsibilities}</p>
            <p>{x.outcome}</p>
            {x.evidence_url && (
              <a
                className="text-link"
                href={x.evidence_url}
                target="_blank"
                rel="noreferrer"
              >
                Review supporting evidence
              </a>
            )}
          </div>
          <GrowthAction
            action="verify"
            data={{ id: x.id, revoke: x.verification !== "self_reported" }}
          >
            {x.verification === "self_reported"
              ? "Verify after reviewing evidence"
              : "Revoke verification"}
          </GrowthAction>
        </div>
      ))}
      <h3>Reported feedback</h3>
      {reports.map((r, i) => (
        <div className="list-row" key={`${r.id}:${i}`}>
          <div>
            <p>{r.reason}</p>
            <p>{r.contribution}</p>
          </div>
          <GrowthAction
            action="moderate"
            data={{
              id: r.id,
              kind: "feedback",
              moderation: r.moderation === "blocked" ? "allowed" : "blocked",
            }}
          >
            {r.moderation === "blocked" ? "Restore" : "Hide feedback"}
          </GrowthAction>
        </div>
      ))}
    </details>
  );
}
