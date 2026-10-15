import { pageActor } from "@/lib/session";
import { organizationContext, teamData } from "@/lib/queries";
import { PageHeading, SectionHeading, Notice } from "@/components/ui";
import { OrganizationSwitch } from "@/components/organization-switch";
import { TeamEditor } from "@/components/team-editor";
import { ApiForm } from "@/components/actions";
import { dateLabel } from "@/lib/time";
export const metadata = { title: "Team & Permissions" };
export default async function Team({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org, organizations } = await organizationContext(actor, p.org, "team"),
    { members, logs } = await teamData(actor, org.id);
  return (
    <>
      <PageHeading
        title="Team Management"
        description="The people who make it happen. Manage your team and their access."
      />
      <OrganizationSwitch
        organizations={organizations}
        current={org}
        path="/organizer/team"
      />
      <div className="three-columns">
        {members.map((m) => (
          <TeamEditor
            member={m}
            organizationId={org.id}
            self={m.user_id === actor.profileId}
            key={m.id}
          />
        ))}
      </div>
      <div className="two-columns spacer">
        <section className="panel">
          <SectionHeading title="Add a Team Member" />
          <ApiForm
            action="team"
            initial={{ organizationId: org.id }}
            submitLabel="Add team member"
          >
            <label className="field">
              Account email
              <input
                name="email"
                type="email"
                required
                placeholder="Existing Convene account email"
                maxLength={254}
              />
            </label>
            <label className="field">
              Organization role
              <select name="role" defaultValue="viewer">
                <option value="viewer">Viewer · analytics</option>
                <option value="editor">Editor · events</option>
                <option value="manager">
                  Manager · events, participants, attendance, analytics
                </option>
              </select>
            </label>
            <Notice>
              Add an existing authenticated account. The member receives an
              in-app notification. Email invitations are not sent. Only owners
              can manage team access.
            </Notice>
          </ApiForm>
        </section>
        <section className="panel">
          <SectionHeading title="Activity Log" />
          <div className="audit-list">
            {logs.length ? (
              logs.map((log) => (
                <article className="audit-item" key={String(log.id)}>
                  <strong>{String(log.action)}</strong>
                  <p>
                    {String(log.display_name || "System")} ·{" "}
                    {dateLabel(String(log.created_at))}
                  </p>
                </article>
              ))
            ) : (
              <p className="muted small">Team activity will appear here.</p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
