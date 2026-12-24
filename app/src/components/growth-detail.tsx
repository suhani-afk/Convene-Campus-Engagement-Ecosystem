import Link from "next/link";
import { pageActor } from "@/lib/session";
import { growthDetail, strings, type Row } from "@/lib/growth";
import { categoryLabel } from "@/lib/categories";
import { PageHeading, Badge } from "./ui";
import { dateLabel } from "@/lib/time";
import { GrowthNav, GrowthAction, GrowthForm, Field, Check } from "./growth-ui";
import { UploadField } from "./actions";

export async function GrowthDetail({
  kind,
  id,
}: {
  kind: "project" | "opportunity";
  id: string;
}) {
  const actor = await pageActor(),
    {
      record: r,
      members,
      items,
      applications,
    } = await growthDetail(actor, kind, id),
    owner = r.owner_id === actor.profileId && !r.is_demo,
    editor =
      kind === "project" &&
      ["owner", "editor"].includes(r.membership) &&
      !r.is_demo;
  return (
    <>
      <PageHeading
        eyebrow={categoryLabel(r.category_id)}
        title={r.title}
        description={r.description}
      />
      <GrowthNav active={kind === "project" ? "/projects" : "/opportunities"} />
      <div className="growth-stack">
        {!!r.is_demo && (
          <div className="notice">
            Applications and edits are unavailable for this activity.
          </div>
        )}
        <section className="panel">
          <div className="growth-tags">
            <Badge>{r.status}</Badge>
            {strings(r.skills).map((s) => (
              <Badge key={s}>{s}</Badge>
            ))}
          </div>
          {kind === "opportunity" ? (
            <>
              <p>
                {r.role} · {r.kind} · {r.minutes} minutes ·{" "}
                {r.cost ? `₹${r.cost}` : "Free"}
              </p>
              <p>
                {dateLabel(r.starts_at)} to {dateLabel(r.ends_at)} ·{" "}
                {r.location}
              </p>
              <p>
                Apply by {dateLabel(r.deadline)} · {r.capacity} places
              </p>
              <p>
                <strong>Potential learning:</strong> {r.learning}
              </p>
              <p>
                <strong>Eligibility:</strong>{" "}
                {r.department || "All departments"};{" "}
                {r.min_year ? `year ${r.min_year}+` : "all study years"};{" "}
                {r.visibility === "campus"
                  ? "campus only"
                  : "all eligible campuses"}
              </p>
              {!owner &&
                !r.is_demo &&
                !applications.some(
                  (a) =>
                    a.user_id === actor.profileId && a.status !== "withdrawn",
                ) && (
                  <GrowthAction action="apply" data={{ id }}>
                    Apply for this role
                  </GrowthAction>
                )}
              {applications
                .filter((a) => a.user_id === actor.profileId)
                .map((a) => (
                  <div key={a.id}>
                    <p>Your application: {a.status}</p>
                    {!["completed", "withdrawn"].includes(a.status) && (
                      <GrowthAction
                        action="application"
                        data={{ id: a.id, status: "withdrawn" }}
                      >
                        Withdraw application
                      </GrowthAction>
                    )}
                  </div>
                ))}
              <GrowthAction
                action="reaction"
                data={{ id, kind, reaction: "save" }}
              >
                Save deadline to calendar
              </GrowthAction>
            </>
          ) : (
            <>
              <p>
                <strong>Objectives:</strong>{" "}
                {r.objectives || "The team is shaping its next milestone."}
              </p>
              <p>
                <strong>Open roles:</strong> {r.open_roles || "No open roles"}
              </p>
              <p>
                <strong>Outcomes:</strong> {r.outcomes || "Work in progress"}
              </p>
              {r.event_id && (
                <Link href={`/events/${r.event_id}`}>Originating event →</Link>
              )}
              <div className="growth-actions">
                {r.repository_url && (
                  <a href={r.repository_url} target="_blank" rel="noreferrer">
                    Repository ↗
                  </a>
                )}
                {r.demo_url && (
                  <a href={r.demo_url} target="_blank" rel="noreferrer">
                    Live preview ↗
                  </a>
                )}
              </div>
              {r.cover_url && (
                <img
                  className="growth-cover"
                  src={r.cover_url}
                  alt={`${r.title} cover`}
                />
              )}
            </>
          )}
        </section>
        {kind === "project" && (
          <>
            <section className="panel">
              <h2>People and contributions</h2>
              {members.map((m) => (
                <div className="list-row" key={m.user_id}>
                  <div>
                    <h3>{m.display_name}</h3>
                    <p className="small muted">{m.role}</p>
                    <p>{m.contribution}</p>
                  </div>
                </div>
              ))}
              {owner && (
                <details>
                  <summary>Manage the team</summary>
                  <GrowthForm action="member" initial={{ project_id: id }}>
                    <Field
                      name="email"
                      label="Existing member's account email"
                      type="email"
                      required
                    />
                    <Field
                      name="role"
                      label="Project role"
                      value="contributor"
                      options={[
                        ["contributor", "Contributor"],
                        ["editor", "Editor"],
                      ]}
                    />
                    <Check name="remove" label="Remove this member instead" />
                  </GrowthForm>
                </details>
              )}
            </section>
            {r.membership && (
              <section className="panel">
                <h2>Work in progress</h2>
                {items.map((i) => (
                  <article key={i.id} className="list-row">
                    <div>
                      <Badge>{i.kind}</Badge>
                      <h3>{i.title}</h3>
                      <p>{i.body}</p>
                      <p className="small muted">
                        {i.author} · {i.status}
                        {i.due_at ? ` · ${dateLabel(i.due_at)}` : ""}
                      </p>
                    </div>
                    {r.status === "active" && (
                      <GrowthAction
                        action="project-item"
                        data={{
                          project_id: id,
                          id: i.id,
                          status: i.status === "done" ? "todo" : "done",
                        }}
                      >
                        {i.status === "done" ? "Reopen" : "Mark done"}
                      </GrowthAction>
                    )}
                  </article>
                ))}
                {!r.is_demo && r.status === "active" && (
                  <details>
                    <summary>Add a task, milestone or update</summary>
                    <GrowthForm
                      action="project-item"
                      initial={{ project_id: id }}
                    >
                      <Field
                        name="kind"
                        label="Type"
                        value="task"
                        options={[
                          ["task", "Task"],
                          ["milestone", "Milestone"],
                          ["update", "Update"],
                        ]}
                      />
                      <Field
                        name="title"
                        label="Item title"
                        required
                        max={160}
                      />
                      <Field name="body" label="Details" area />
                      <Field
                        name="assignee_id"
                        label="Assigned member"
                        value={actor.profileId}
                        options={members.map((m) => [
                          String(m.user_id),
                          String(m.display_name),
                        ])}
                      />
                      <Field
                        name="due_at"
                        label="Due at (IST, optional)"
                        type="datetime-local"
                      />
                    </GrowthForm>
                  </details>
                )}
              </section>
            )}
            {editor && (
              <details className="panel">
                <summary>Edit project details</summary>
                <GrowthForm action="project" initial={{ id }}>
                  <Field
                    name="title"
                    label="Project title"
                    value={r.title}
                    required
                    max={160}
                  />
                  <Field
                    name="description"
                    label="Description"
                    value={r.description}
                    area
                  />
                  <Field
                    name="objectives"
                    label="Objectives"
                    value={r.objectives}
                    area
                  />
                  <Field
                    name="outcomes"
                    label="Outcomes"
                    value={r.outcomes}
                    area
                  />
                  <Field
                    name="open_roles"
                    label="Open roles"
                    value={r.open_roles}
                  />
                  <Field
                    name="repository_url"
                    label="Repository link"
                    value={r.repository_url}
                    type="url"
                  />
                  <Field
                    name="demo_url"
                    label="Preview link"
                    value={r.demo_url}
                    type="url"
                  />
                  <UploadField
                    name="cover_url"
                    label="Project cover"
                    initialValue={r.cover_url}
                  />
                </GrowthForm>
              </details>
            )}
            {owner && (
              <section className="panel">
                <h2>Lifecycle and showcase</h2>
                <GrowthForm action="project-status" initial={{ id }}>
                  <Field
                    name="status"
                    label="Project status"
                    value={r.status}
                    options={[
                      ["active", "Active"],
                      ["completed", "Completed"],
                      ["archived", "Archived"],
                    ]}
                  />
                  <Field
                    name="visibility"
                    label="Showcase audience"
                    value={r.visibility}
                    options={[
                      ["private", "Private"],
                      ["campus", "Campus"],
                      ["public", "Public"],
                    ]}
                  />
                  <Check
                    name="published"
                    label="Publish in the project showcase"
                    checked={!!r.published}
                  />
                </GrowthForm>
                {r.status === "completed" && (
                  <details>
                    <summary>
                      Verify a teammate's completed contribution
                    </summary>
                    <GrowthForm
                      action="contribution"
                      initial={{ project_id: id }}
                    >
                      <Field
                        name="user_id"
                        label="Team member"
                        options={members
                          .filter((m) => m.user_id !== actor.profileId)
                          .map((m) => [
                            String(m.user_id),
                            String(m.display_name),
                          ])}
                      />
                      <Field
                        name="contribution"
                        label="Describe the verified contribution"
                        required
                        area
                      />
                    </GrowthForm>
                    <p className="small muted">
                      Only another member's contribution can be verified. This
                      adds one distinct experience to their passport.
                    </p>
                  </details>
                )}
              </section>
            )}
          </>
        )}
        {kind === "opportunity" && owner && (
          <>
            <section className="panel">
              <h2>Applications</h2>
              {applications.map((a) => (
                <article className="growth-feedback" key={a.id}>
                  <h3>{a.display_name}</h3>
                  <Badge>{a.status}</Badge>
                  {a.status === "applied" && (
                    <GrowthAction
                      action="application"
                      data={{ id: a.id, status: "accepted" }}
                    >
                      Accept application
                    </GrowthAction>
                  )}
                  {a.status === "accepted" && (
                    <GrowthForm
                      action="application"
                      initial={{ id: a.id, status: "completed" }}
                      label="Verify completed contribution"
                    >
                      <Field
                        name="contribution"
                        label="What did this volunteer contribute?"
                        required
                        area
                      />
                      <p className="small muted">
                        Available after this activity ends.
                      </p>
                    </GrowthForm>
                  )}
                  {a.contribution && <p>{a.contribution}</p>}
                </article>
              ))}
            </section>
            <GrowthForm action="opportunity-status" initial={{ id }}>
              <Field
                name="status"
                label="Opportunity status"
                value={r.status}
                options={[
                  ["open", "Open"],
                  ["closed", "Closed"],
                  ["cancelled", "Cancelled"],
                ]}
              />
            </GrowthForm>
          </>
        )}
        {(kind === "project"
          ? !!r.membership
          : owner ||
            applications.some(
              (a) =>
                a.user_id === actor.profileId &&
                ["accepted", "completed"].includes(a.status),
            )) &&
          !r.is_demo && (
            <details className="panel">
              <summary>Give structured feedback</summary>
              <FeedbackForm
                type={kind}
                id={id}
                people={members.map((m) => ({
                  id: m.user_id,
                  name: m.display_name,
                }))}
                current={actor.profileId}
              />
            </details>
          )}
        {actor.roles.includes("admin") && kind === "project" && (
          <GrowthAction
            action="moderate"
            data={{
              id,
              kind,
              moderation: r.moderation === "blocked" ? "allowed" : "blocked",
            }}
          >
            {r.moderation === "blocked"
              ? "Restore showcase"
              : "Hide from showcase"}
          </GrowthAction>
        )}
      </div>
    </>
  );
}
export function FeedbackForm({
  type,
  id,
  people,
  current,
}: {
  type: string;
  id: string;
  people: { id: string; name: string }[];
  current: string;
}) {
  return (
    <GrowthForm
      action="feedback"
      initial={{ context_type: type, context_id: id }}
      label="Send feedback"
    >
      <Field
        name="subject_id"
        label="Feedback recipient"
        options={people
          .filter((p) => p.id !== current)
          .map((p) => [p.id, p.name])}
      />
      <Field name="responsibility" label="Their responsibility" required area />
      <Field name="contribution" label="Their contribution" required area />
      <Field
        name="collaboration"
        label="How did they collaborate?"
        required
        area
      />
      <Field name="strengths" label="Strengths demonstrated" required area />
      <Field name="next_steps" label="Suggested next steps" required area />
    </GrowthForm>
  );
}
