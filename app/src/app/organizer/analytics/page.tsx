import { Download, Ticket, Users, BarChart3, CalendarDays } from "lucide-react";
import { pageActor } from "@/lib/session";
import { organizationContext, analytics } from "@/lib/queries";
import { PageHeading, Stat } from "@/components/ui";
import { OrganizationSwitch } from "@/components/organization-switch";
import { RegistrationChart, CategoryChart } from "@/components/charts";
export const metadata = { title: "Event Analytics" };
export default async function Analytics({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org, organizations } = await organizationContext(
      actor,
      p.org,
      "analytics",
    ),
    a = await analytics(actor, org.id);
  return (
    <>
      <PageHeading
        title="Deep-dive Analytics"
        description="Understand the moments that bring your community together."
      >
        <a
          className="btn secondary"
          href={`/api/exports?kind=analytics&org=${org.id}`}
        >
          <Download size={16} /> Export report
        </a>
      </PageHeading>
      <OrganizationSwitch
        organizations={organizations}
        current={org}
        path="/organizer/analytics"
      />
      <div className="stats-grid four">
        <Stat
          label="Confirmed registrations"
          value={a.registered}
          icon={<Ticket size={22} />}
        />
        <Stat
          label="Total events"
          value={a.events}
          icon={<CalendarDays size={22} />}
        />
        <Stat
          label="Attendance rate"
          value={`${a.attendanceRate.toFixed(1)}%`}
          detail="Completed events only"
          icon={<Users size={22} />}
        />
        <Stat
          label="Capacity utilization"
          value={`${a.capacityRate.toFixed(1)}%`}
          detail="Confirmed / total event capacity"
          icon={<BarChart3 size={22} />}
        />
      </div>
      <div className="workspace-grid">
        <section className="panel chart-panel">
          <h2>Registration Trends</h2>
          <p className="muted">Confirmed registrations by registration date</p>
          <RegistrationChart data={a.trends} />
        </section>
        <section className="panel">
          <h2>Event Categories</h2>
          <CategoryChart data={a.categories} />
        </section>
      </div>
      <div className="two-columns spacer">
        <section className="panel">
          <h2>Event Popularity</h2>
          {a.performance.length ? (
            a.performance.map((e) => (
              <div key={e.name} style={{ marginTop: 22 }}>
                <div
                  className="inline"
                  style={{ justifyContent: "space-between" }}
                >
                  <span className="small">{e.name}</span>
                  <strong className="small">{e.registrations}</strong>
                </div>
                <div className="progress">
                  <span
                    style={{
                      width: `${(e.registrations / Math.max(1, ...a.performance.map((x) => x.registrations))) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="muted small spacer">No event data yet.</p>
          )}
        </section>
        <section className="panel cream">
          <h2>A clearer picture.</h2>
          <p className="prose" style={{ marginTop: 20 }}>
            Attendance rate uses confirmed registrations for events that have
            ended. Capacity utilization uses confirmed registrations divided by
            total event capacity. Cancelled registrations are excluded.
          </p>
          <p className="muted small" style={{ marginTop: 20 }}>
            {a.attended} recorded check-ins · {a.registered} currently confirmed
            registrations
          </p>
        </section>
      </div>
    </>
  );
}
