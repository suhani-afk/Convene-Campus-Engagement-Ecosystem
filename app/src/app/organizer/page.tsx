import Link from "next/link";
import {
  Download,
  Ticket,
  Users,
  CalendarDays,
  Plus,
  ArrowRight,
} from "lucide-react";
import { pageActor } from "@/lib/session";
import {
  userOrganizations,
  organizationContext,
  analytics,
} from "@/lib/queries";
import {
  PageHeading,
  Stat,
  SectionHeading,
  Badge,
  Notice,
} from "@/components/ui";
import { RegistrationChart } from "@/components/charts";
import { ApiForm } from "@/components/actions";
import { OrganizationSwitch } from "@/components/organization-switch";
import { dateLabel } from "@/lib/time";
export const metadata = { title: "Organizer Overview" };
export default async function Organizer({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
  }>;
}) {
  const actor = await pageActor(),
    params = await searchParams,
    all = await userOrganizations(actor);
  if (!all.some((o) => o.is_approved === 1))
    return (
      <>
        <PageHeading
          title="Bring your campus together."
          description="Great events start with a community. Request an organization workspace to get started."
        />
        {all.length > 0 && (
          <section className="panel" style={{ marginBottom: 25 }}>
            <h2>Awaiting approval</h2>
            {all.map((o) => (
              <div className="list-row" key={o.id}>
                <div>
                  <h3>{o.name}</h3>
                  <p>{o.college_name}</p>
                </div>
                <Badge>Pending administrator review</Badge>
              </div>
            ))}
          </section>
        )}
        <section className="panel" style={{ maxWidth: 700 }}>
          <SectionHeading title="Request an organization" />
          <ApiForm
            action="request-organization"
            submitLabel="Submit for approval"
          >
            <label className="field">
              Organization name
              <input name="name" required minLength={3} maxLength={100} />
            </label>
            <label className="field">
              Category
              <input
                name="category"
                required
                minLength={2}
                maxLength={60}
                placeholder="e.g. Technology, Arts, Community"
              />
            </label>
            <label className="field">
              Tell us about your organization
              <textarea
                name="description"
                minLength={20}
                maxLength={2000}
                required
              />
            </label>
            <Notice>
              A platform administrator must approve your organization before you
              can publish events. No organizer privileges are granted by signing
              up.
            </Notice>
          </ApiForm>
        </section>
      </>
    );
  const { org, organizations } = await organizationContext(actor, params.org);
  if (!org.permissions.includes("analytics"))
    return (
      <>
        <PageHeading
          title="Your Organizer Workspace"
          description={`Welcome to ${org.name}. Your team role controls the tools available to you.`}
        />
        <OrganizationSwitch organizations={organizations} current={org} />
        <section className="panel">
          <h2>Make something happen.</h2>
          <div className="inline wrap spacer">
            {org.permissions.includes("events") && (
              <Link className="btn" href={`/organizer/events?org=${org.id}`}>
                Manage events
              </Link>
            )}
            {org.permissions.includes("registrations") && (
              <Link
                className="btn"
                href={`/organizer/registrations?org=${org.id}`}
              >
                View participants
              </Link>
            )}
            {org.permissions.includes("attendance") && (
              <Link className="btn" href={`/organizer/check-in?org=${org.id}`}>
                Check in tickets
              </Link>
            )}
          </div>
        </section>
      </>
    );
  const a = await analytics(actor, org.id);
  return (
    <>
      <PageHeading
        title="Dashboard Overview"
        description="Welcome back. Here’s a summary of your campus events."
      >
        <a
          className="btn secondary"
          href={`/api/exports?kind=analytics&org=${org.id}`}
        >
          <Download size={16} /> Export report
        </a>
      </PageHeading>
      <OrganizationSwitch organizations={organizations} current={org} />
      <div className="stats-grid">
        <Stat
          label="Total registrations"
          value={a.registered.toLocaleString("en-IN")}
          icon={<Ticket size={23} />}
          detail="Confirmed registrations across your organization"
        />
        <Stat
          label="Attendance rate"
          value={`${a.attendanceRate.toFixed(1)}%`}
          icon={<Users size={23} />}
          detail="For events that have ended"
        />
        <Stat
          label="Upcoming events"
          value={a.upcoming}
          icon={<CalendarDays size={23} />}
          detail={`${a.published} published · ${a.events} total events`}
        />
      </div>
      <div className="workspace-grid">
        <section className="panel chart-panel">
          <h2>Registration Trends</h2>
          <p className="muted">
            Daily confirmed registrations · latest 30 registration dates
          </p>
          <RegistrationChart data={a.trends} />
        </section>
        <section className="panel">
          <SectionHeading title="Recent Registrations" />
          {a.recent.length ? (
            a.recent.map((r, i) => (
              <div className="list-row" key={i}>
                <span className="avatar">{r.display_name.slice(0, 1)}</span>
                <div>
                  <h3>
                    {r.display_name}
                  </h3>
                  <p>{r.title}</p>
                  <p>{dateLabel(r.registered_at)}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="muted small">New registrations will appear here.</p>
          )}
          {org.permissions.includes("registrations") && (
            <Link
              className="text-link inline spacer"
              href={`/organizer/registrations?org=${org.id}`}
            >
              View all activity <ArrowRight size={14} />
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
