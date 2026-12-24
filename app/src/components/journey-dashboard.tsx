"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Laptop,
  Users,
  Leaf,
  CalendarDays,
  Clock,
  Share2,
  Sprout,
  FlaskConical,
  CheckCircle2,
} from "lucide-react";
import { OrganicGrove } from "./organic-grove";
import { BotanicalSymbol } from "./botanical-symbol";
import { botanicalCategories } from "@/lib/botanical-categories";
import { categories, categoryLabel } from "@/lib/categories";
import { stepEvidence } from "@/lib/journey-evidence";
import { ApiForm, ActionButton } from "./actions";
import { Field } from "./growth-fields";
import { Choices } from "./growth-choices";
type Row = Record<string, any>;
const list = (value: any): string[] => {
  if (Array.isArray(value)) return value.map(String);
  try {
    return JSON.parse(value || "[]").map(String);
  } catch {
    return String(value || "")
      .split(",")
      .filter(Boolean);
  }
};
const date = (s: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(s));
export function JourneyDashboard({
  experiences,
  samples,
  counts,
  preferences: p,
  paths,
  journey,
  suggestions,
  total,
}: {
  experiences: Row[];
  samples: Row[];
  counts: Record<string, number>;
  preferences: Row;
  paths: { id: string; name: string; categories: string[]; steps: string[] }[];
  journey?: Row;
  suggestions: Row[];
  total: number;
}) {
  const [view, setView] = useState("tree"),
    [filter, setFilter] = useState("all"),
    [tab, setTab] = useState("interests"),
    [selected, setSelected] = useState<Row | null>(samples[0] || null),
    [allPaths, setAllPaths] = useState(false);
  const shown = experiences.filter(
      (x) =>
        filter === "all" ||
        (filter === "verified"
          ? x.verification !== "self_reported"
          : x.verification === "self_reported"),
    ),
    area = selected?.category_id,
    botanical = botanicalCategories[area] || botanicalCategories.community;
  const activePath = paths.find((x) => x.id === journey?.pathway_id),
    visiblePaths = allPaths
      ? paths
      : [
          ...(activePath ? [activePath] : []),
          ...paths.filter((x) => x !== activePath),
        ].slice(0, 2);
  return (
    <div className="journey-reference-grid">
      <section className="panel campus-journey-card">
        <div className="journey-card-heading">
          <div>
            <h2>Your campus journey</h2>
            <p>Every experience adds a new branch.</p>
          </div>
          <div
            className="journey-segment"
            role="group"
            aria-label="Journey view"
          >
            {["tree", "timeline"].map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === "tree" ? "Tree" : "Timeline"}
              </button>
            ))}
          </div>
        </div>
        {view === "tree" ? (
          <div className="campus-tree-layout">
            <OrganicGrove
              experiences={samples}
              counts={counts}
              interests={list(p.interests)}
              compact
              onSelect={setSelected}
            />
            <aside className="journey-evidence-card">
              {selected ? (
                <>
                  <div className="journey-category-heading">
                    <svg viewBox="-24 -25 48 50" aria-label={botanical.flower}>
                      <BotanicalSymbol category={area} />
                    </svg>
                    <div>
                      <h3 style={{ color: botanical.color }}>
                        {categoryLabel(area)}
                      </h3>
                      <span>{counts[area] || 0} confirmed experiences</span>
                    </div>
                  </div>
                  <div className="journey-evidence-body">
                    <p className="small muted">
                      <CalendarDays size={13} />
                      {date(selected.occurred_at)}
                    </p>
                    <strong>{selected.title}</strong>
                    <p>
                      {selected.outcome ||
                        selected.responsibilities ||
                        "Explore the contribution behind this moment."}
                    </p>
                    <p className="small muted">
                      {selected.role} ·{" "}
                      {selected.verification.replaceAll("_", " ")}
                    </p>
                  </div>
                  <Link
                    className="btn"
                    href={`/passport#experience-${selected.id}`}
                  >
                    View experience →
                  </Link>
                </>
              ) : (
                <>
                  <Sprout size={32} />
                  <h3>Your story starts here</h3>
                  <p>
                    Confirm your first activity to grow a leaf. Add an outside
                    experience to your passport or discover something new.
                  </p>
                  <Link className="btn" href="/events">
                    Explore events →
                  </Link>
                </>
              )}
            </aside>
          </div>
        ) : (
          <div className="journey-mini-timeline">
            {samples.length ? (
              samples.slice(0, 6).map((e) => (
                <Link key={e.id} href={`/passport#experience-${e.id}`}>
                  <span>{date(e.occurred_at)}</span>
                  <strong>{e.title}</strong>
                  <small>{e.role}</small>
                </Link>
              ))
            ) : (
              <p>Your confirmed experiences will appear here.</p>
            )}
            <Link className="text-link" href="/passport">
              View complete timeline →
            </Link>
          </div>
        )}
        <div className="journey-botanical-legend">
          <div>
            <Leaf size={26} />
            <span>
              <strong>Attendance</strong>
              <small>You showed up</small>
            </span>
          </div>
          <div>
            <svg viewBox="-24 -24 48 48" aria-hidden="true">
              <BotanicalSymbol category="service" />
            </svg>
            <span>
              <strong>Contribution</strong>
              <small>You made a difference</small>
            </span>
          </div>
          <div>
            <svg viewBox="-24 -24 48 48" aria-hidden="true">
              <BotanicalSymbol category="learning" fruit />
            </svg>
            <span>
              <strong>Achievement</strong>
              <small>You reached a milestone</small>
            </span>
          </div>
        </div>
        <p className="journey-fine-print">
          Growth follows confirmed records. Attendance does not certify skill
          mastery.
        </p>
      </section>
      <section className="panel journey-experiences-card">
        <div className="journey-card-heading">
          <div>
            <h2>Your experiences</h2>
            <p>A record of the moments that shape your journey.</p>
          </div>
        </div>
        <div
          className="journey-filter-tabs"
          role="group"
          aria-label="Filter experiences"
        >
          {[
            ["all", `All (${total})`],
            [
              "verified",
              `Confirmed (${experiences.filter((x) => x.verification !== "self_reported").length})`,
            ],
            [
              "self",
              `Self-reported (${experiences.filter((x) => x.verification === "self_reported").length})`,
            ],
          ].map(([v, label]) => (
            <button
              key={v}
              aria-pressed={filter === v}
              onClick={() => setFilter(v)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="journey-experience-list">
            {shown.slice(0, 2).map((e) => (
            <article key={e.id}>
              <span
                className="journey-experience-icon"
                style={{ color: botanicalCategories[e.category_id]?.color }}
              >
                {e.category_id === "research" ? (
                  <FlaskConical size={25} />
                ) : (
                  <Sprout size={25} />
                )}
              </span>
              <div className="journey-experience-content">
                <div className="row-between">
                  <p className="small muted">
                    {date(e.occurred_at)} · {e.role}
                  </p>
                  <span
                    className={`journey-verification ${e.verification === "self_reported" ? "self" : "confirmed"}`}
                  >
                    {e.verification === "self_reported"
                      ? "◷ Self-reported"
                      : e.verification === "attendance"
                        ? "✓ Attendance confirmed"
                        : "✓ Verified contribution"}
                  </span>
                </div>
                <Link href={`/passport#experience-${e.id}`}>
                  <h3>{e.title}</h3>
                </Link>
                <p>
                  {e.outcome ||
                    e.responsibilities ||
                    "An experience in your campus story."}
                </p>
                <div className="journey-skills">
                  <span>Skills practised</span>
                  {list(e.skills)
                    .slice(0, 3)
                    .map((s) => (
                      <span className="badge" key={s}>
                        {s}
                      </span>
                    ))}
                </div>
              </div>
            </article>
          ))}
          {!shown.length && (
            <p className="muted">
              No experiences in this view yet. Every journey starts somewhere.
            </p>
          )}
        </div>
        <Link href="/passport" className="text-link journey-panel-footer">
          View all experiences →
        </Link>
      </section>
      <section className="panel journey-paths-card">
        <div className="journey-card-heading">
          <div>
            <h2>Possible paths to explore</h2>
            <p>Choose a direction. You can change it anytime.</p>
          </div>
        </div>
        <div className="journey-compact-paths">
          {visiblePaths.map((path) => {
            const chosen =
                journey?.pathway_id === path.id && journey.status !== "left",
              related = samples.filter((e) =>
                path.categories.includes(e.category_id),
              );
            return (
              <article className={chosen ? "selected" : ""} key={path.id}>
                {chosen && (
                  <span className="journey-selected-badge">
                    ✓ {journey!.status === "paused" ? "Paused" : "Selected"}
                  </span>
                )}
                <div className="journey-path-title">
                  <span>
                    {path.id === "build" ? (
                      <Laptop size={26} />
                    ) : (
                      <Users size={26} />
                    )}
                  </span>
                  <div>
                    <h3>{path.name}</h3>
                    <p>
                      {path.id === "build"
                        ? "Turn your ideas into real projects and skills."
                        : path.id === "serve"
                          ? "Make a positive impact on campus and beyond."
                          : path.id === "play"
                            ? "Find a rhythm through practice and teamwork."
                            : "Make, collaborate and share your creativity."}
                    </p>
                  </div>
                </div>
                <ol>
                  {path.steps.map((step, i) => {
                    const evidence = stepEvidence(related, path.id, i);
                    return (
                      <li key={step}>
                        <span className={evidence.length ? "done" : ""}>
                          {evidence.length ? "✓" : i + 1}
                        </span>
                        <details>
                          <summary>{step}</summary>
                          <p>
                            {evidence.length
                              ? "Supported by your confirmed experience."
                              : "A possible next step, with alternatives welcome."}
                          </p>
                          {evidence.slice(0, 2).map((e) => (
                            <Link
                              key={e.id}
                              href={`/passport#experience-${e.id}`}
                            >
                              {e.title} →
                            </Link>
                          ))}
                          {!evidence.length &&
                            suggestions
                              .filter((s) =>
                                path.categories.includes(s.category_id),
                              )
                              .slice(0, 2)
                              .map((s) => (
                                <div key={s.id}>
                                  <Link href={s.href}>{s.title} →</Link>
                                  <p>{s.reasons.join(". ")}</p>
                                </div>
                              ))}
                          {!evidence.length &&
                            !suggestions.some((s) =>
                              path.categories.includes(s.category_id),
                            ) && (
                              <p>
                                No suitable activity is available right now.
                                Explore another direction or add outside
                                experience.
                              </p>
                            )}
                          <Link className="text-link" href="/calendar">
                            Check your availability →
                          </Link>
                        </details>
                      </li>
                    );
                  })}
                </ol>
                <div className="journey-path-controls">
                  {chosen ? (
                    <>
                      <Link
                        className="btn"
                        href={
                          path.id === "serve"
                            ? "/opportunities"
                            : "/recommendations"
                        }
                      >
                        {path.id === "serve"
                          ? "Find volunteering"
                          : "Explore next steps"}{" "}
                        →
                      </Link>
                      <div>
                        <ActionButton
                          action="growth-journey"
                          data={{
                            pathway_id: path.id,
                            status:
                              journey!.status === "paused"
                                ? "active"
                                : "paused",
                          }}
                          className="text-link"
                        >
                          {journey!.status === "paused" ? "Resume" : "Pause"}
                        </ActionButton>
                        <ActionButton
                          action="growth-journey"
                          data={{ pathway_id: path.id, status: "left" }}
                          className="text-link"
                        >
                          Leave
                        </ActionButton>
                      </div>
                    </>
                  ) : (
                    <ActionButton
                      action="growth-journey"
                      data={{ pathway_id: path.id, status: "active" }}
                      className="btn"
                    >
                      Choose this direction →
                    </ActionButton>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <button
          className="text-link journey-panel-footer"
          onClick={() => setAllPaths(!allPaths)}
        >
          {allPaths ? "Show fewer directions" : "Explore all directions"} →
        </button>
        <p className="journey-fine-print">
          Flexible suggestions, not prerequisites or predictions. Your other
          features stay available.
        </p>
      </section>
      <section className="panel shape-journey-card" id="preferences">
        <div className="journey-card-heading">
          <div>
            <h2>Shape your journey</h2>
            <p>Set your preferences to get better recommendations.</p>
          </div>
        </div>
        <div
          className="journey-preference-tabs"
          role="group"
          aria-label="Journey preferences"
        >
          {(
            [
              ["interests", "Interests", Leaf],
              ["availability", "Availability", Clock],
              ["sharing", "Sharing", Share2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id as string}
              aria-pressed={tab === id}
              onClick={() => setTab(id as string)}
            >
              {typeof Icon !== "string" && <Icon size={16} />} {label as string}
            </button>
          ))}
        </div>
        <ApiForm
          action="growth-preferences"
          submitLabel="Save journey preferences"
        >
          <div hidden={tab !== "interests"}>
            <Choices
              name="interests"
              label="What would you like to explore?"
              initial={list(p.interests)}
              options={categories.map((c) => [c[0], c[1]])}
            />
            <div className="form-grid">
              <Field
                name="skills"
                label="Skills you want to explore"
                value={list(p.skills).join(", ")}
              />
              <Field
                name="goals"
                label="Your goal"
                value={list(p.goals).join(", ")}
              />
            </div>
            <Field
              name="roles"
              label="Preferred roles"
              value={list(p.roles).join(", ")}
            />
          </div>
          <div hidden={tab !== "availability"}>
            <Choices
              name="available_days"
              label="Available days"
              initial={list(p.available_days)}
              options={[
                "Sunday",
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
              ].map((d, i) => [String(i), d])}
            />
            <div className="form-grid">
              <Field
                name="max_minutes"
                label="Maximum commitment (minutes)"
                type="number"
                value={p.max_minutes}
              />
              <Field
                name="max_cost"
                label="Maximum cost (INR)"
                type="number"
                value={p.max_cost}
              />
            </div>
            <Field
              name="location"
              label="Preferred location (optional)"
              value={p.location}
            />
            <label className="check-label">
              <input
                type="checkbox"
                name="campus_only"
                defaultChecked={!!p.campus_only}
              />
              Recommend only my campus
            </label>
          </div>
          <div hidden={tab !== "sharing"}>
            <label className="check-label">
              <input
                type="checkbox"
                name="portfolio_public"
                defaultChecked={!!p.portfolio_public}
              />
              Enable my shared portfolio (only entries I choose will appear)
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                name="leaderboard_opt_in"
                defaultChecked={!!p.leaderboard_opt_in}
              />
              Show my name and contribution points in leaderboards
            </label>
            <Link className="text-link" href="/passport">
              Choose shared experiences →
            </Link>
          </div>
          <div className="journey-availability-summary">
            <CalendarDays size={18} />
            <div>
              <strong>Current availability</strong>
              <p>
                {list(p.available_days).length} days · Up to {p.max_minutes}{" "}
                minutes ·{" "}
                {Number(p.max_cost) === 0
                  ? "Free activities"
                  : `Up to ₹${p.max_cost}`}
              </p>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => setTab("availability")}
            >
              Edit
            </button>
          </div>
        </ApiForm>
        <p className="journey-preference-note">
          <CheckCircle2 size={16} /> Your choices guide suggestions. You can
          change them anytime.
        </p>
      </section>
    </div>
  );
}
