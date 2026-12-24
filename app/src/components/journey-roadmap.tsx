import Link from "next/link";
import { BookOpen, Sprout, Users, Flag } from "lucide-react";
import { stepEvidence } from "@/lib/journey-evidence";
import { GrowthAction } from "./growth-ui";
type Row = Record<string, any>;
export function JourneyRoadmap({
  paths,
  experiences,
  journey,
  suggestions,
}: {
  paths: { id: string; name: string; categories: string[]; steps: string[] }[];
  experiences: Row[];
  journey?: Row;
  suggestions: Row[];
}) {
  const icons = [BookOpen, Sprout, Users, Flag];
  return (
    <section>
      <h2>Your next chapter</h2>
      <p className="muted">
        Follow a direction, take a detour, or pause. This is your journey, not a
        race.
      </p>
      <div className="growth-grid">
        {paths.map((path) => {
          const chosen =
              journey?.pathway_id === path.id && journey.status !== "left",
            related = experiences.filter((x) =>
              path.categories.includes(x.category_id),
            );
          const evidence = path.steps.map((_, i) =>
              stepEvidence(related, path.id, i),
            ),
            next = evidence.findIndex((x) => !x.length);
          return (
            <article className="panel journey-map" key={path.id}>
              <p className="eyebrow">
                {chosen ? journey!.status : "POSSIBLE DIRECTION"}
              </p>
              <h3>{path.name}</h3>
              <p className="small muted">
                Start anywhere · alternatives welcome
              </p>
              <ol className="journey-path">
                {path.steps.map((step, i) => {
                  const Icon = icons[i],
                    completed = !!evidence[i].length,
                    state = completed
                      ? "Completed"
                      : chosen && journey?.status === "paused"
                        ? "Paused"
                        : i === next
                          ? "Suggested next"
                          : "Planned";
                  const candidates = suggestions
                    .filter((s) => path.categories.includes(s.category_id))
                    .slice(0, 2);
                  return (
                    <li
                      key={step}
                      className={`journey-stop ${completed ? "complete" : i === next ? "next" : ""}`}
                    >
                      <details>
                        <summary>
                          <span className="journey-node">
                            <Icon size={24} />
                            {completed && (
                              <span className="journey-check">✓</span>
                            )}
                          </span>
                          <span>
                            <small>{state}</small>
                            <strong>{step}</strong>
                          </span>
                        </summary>
                        <div className="journey-node-detail">
                          <p>
                            {
                              [
                                "Discover a welcoming introduction and explore the basics.",
                                "Apply an idea through a manageable practical experience.",
                                "Collaborate, contribute and take responsibility with others.",
                                "Create evidence of your learning and share an outcome.",
                              ][i]
                            }
                          </p>
                          <p className="small muted">
                            Practise:{" "}
                            {path.id === "serve"
                              ? "communication and community collaboration"
                              : path.id === "play"
                                ? "teamwork and consistency"
                                : path.id === "create"
                                  ? "creative practice and storytelling"
                                  : "problem solving and teamwork"}
                            .
                          </p>
                          {completed ? (
                            <>
                              <p className="eyebrow">
                                SUPPORTED BY CONFIRMED EXPERIENCE
                              </p>
                              {evidence[i].slice(0, 3).map((e) => (
                                <p key={e.id}>
                                  <Link
                                    className="text-link"
                                    href={`/passport#experience-${e.id}`}
                                  >
                                    {e.title} →
                                  </Link>
                                </p>
                              ))}
                            </>
                          ) : (
                            <>
                              <p className="small">
                                These are eligible possibilities in this area.
                                Choose the activity that fits this step; joining
                                alone does not complete it.
                              </p>
                              {candidates.length ? (
                                candidates.map((c) => (
                                  <div key={c.id}>
                                    <Link className="text-link" href={c.href}>
                                      {c.title} →
                                    </Link>
                                    <p className="small muted">
                                      {c.minutes || 120} min ·{" "}
                                      {c.reasons.join(". ")}
                                    </p>
                                  </div>
                                ))
                              ) : (
                                <p>
                                  No matching activity is available right now.
                                  Explore alternatives or record an outside
                                  experience in your passport.
                                </p>
                              )}
                              <Link
                                href="/recommendations"
                                className="text-link"
                              >
                                Explore alternatives →
                              </Link>
                            </>
                          )}
                          <p>
                            <Link className="text-link" href="/calendar">
                              Check your calendar →
                            </Link>
                          </p>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
              <div className="growth-actions">
                <GrowthAction
                  action="journey"
                  data={{ pathway_id: path.id, status: "active" }}
                >
                  {chosen ? "Resume this direction" : "Choose this direction"}
                </GrowthAction>
                {chosen && (
                  <>
                    <GrowthAction
                      action="journey"
                      data={{ pathway_id: path.id, status: "paused" }}
                    >
                      Pause
                    </GrowthAction>
                    <GrowthAction
                      action="journey"
                      data={{ pathway_id: path.id, status: "left" }}
                    >
                      Leave
                    </GrowthAction>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="small muted">
        Completed nodes link to evidence, not certificates of mastery. Planned
        nodes never lock other features.
      </p>
    </section>
  );
}
