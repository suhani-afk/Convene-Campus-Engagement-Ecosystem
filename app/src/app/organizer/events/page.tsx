import Link from "next/link";
import { Plus, Users, PenLine, ArrowUpRight } from "lucide-react";
import { pageActor } from "@/lib/session";
import { organizationContext, organizationEvents } from "@/lib/queries";
import { PageHeading, Badge, EmptyState } from "@/components/ui";
import { OrganizationSwitch } from "@/components/organization-switch";
import { ActionButton } from "@/components/actions";
import { dateLabel, registrationState, epoch } from "@/lib/time";
export const metadata = { title: "Events Manager" };
export default async function Manager({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
    status?: string;
    q?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org, organizations } = await organizationContext(actor, p.org, "events"),
    events = await organizationEvents(actor, org.id),
    rows = events.filter(
      (e) =>
        (!p.status || e.status === p.status) &&
        (!p.q || e.title.toLowerCase().includes(p.q.toLowerCase())),
    );
  return (
    <>
      <PageHeading
        title="Events Manager"
        description="Create, curate and manage your campus experiences."
      >
        <Link className="btn" href={`/organizer/events/new?org=${org.id}`}>
          <Plus size={17} /> Create New Event
        </Link>
      </PageHeading>
      <OrganizationSwitch
        organizations={organizations}
        current={org}
        path="/organizer/events"
      />
      <form className="filter-bar" action="/organizer/events">
        <input name="org" type="hidden" value={org.id} />
        <input
          name="q"
          placeholder="Search your events"
          defaultValue={p.q}
          aria-label="Search your events"
        />
        <select
          name="status"
          defaultValue={p.status || ""}
          aria-label="Filter by event status"
        >
          <option value="">All statuses</option>
          {["draft", "published", "completed", "cancelled"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button className="btn compact secondary">Apply filters</button>
      </form>
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Status</th>
                <th>Registrations</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="title-cell">{e.title}</span>
                    <span className="small muted">
                      {dateLabel(e.starts_at)} · {e.category}
                    </span>
                  </td>
                  <td>
                    <Badge
                      tone={
                        e.status === "published"
                          ? "success"
                          : e.status === "cancelled"
                            ? "danger"
                            : ""
                      }
                    >
                      {e.status}
                    </Badge>
                    <span className="small muted">
                      {registrationState(e, e.confirmed_count)}
                    </span>
                  </td>
                  <td>
                    {e.confirmed_count} / {e.capacity}
                    <div className="progress">
                      <span
                        style={{
                          width: `${(e.confirmed_count / e.capacity) * 100}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td>
                    <div className="table-actions">
                      {["draft", "published"].includes(e.status) && (
                        <Link
                          className="btn secondary"
                          href={`/organizer/events/${e.id}/edit?org=${org.id}`}
                        >
                          <PenLine size={13} /> Edit
                        </Link>
                      )}
                      {org.permissions.includes("registrations") && (
                        <Link
                          className="btn secondary"
                          href={`/organizer/registrations?org=${org.id}&event=${e.id}`}
                        >
                          <Users size={13} /> Participants
                        </Link>
                      )}
                      {e.status === "published" && (
                        <>
                          <ActionButton
                            action="transition-event"
                            data={{ eventId: e.id, status: "draft" }}
                            className="btn secondary"
                            disabled={epoch(e.starts_at) <= Date.now()}
                          >
                            Unpublish
                          </ActionButton>
                          <ActionButton
                            action="transition-event"
                            data={{ eventId: e.id, status: "completed" }}
                            className="btn secondary"
                            disabled={epoch(e.ends_at) > Date.now()}
                          >
                            Complete
                          </ActionButton>
                        </>
                      )}
                      {e.status === "draft" && (
                        <ActionButton
                          action="transition-event"
                          data={{ eventId: e.id, status: "published" }}
                          className="btn secondary"
                        >
                          Publish
                        </ActionButton>
                      )}
                      {["draft", "published"].includes(e.status) && (
                        <ActionButton
                          className="btn danger"
                          action="transition-event"
                          data={{ eventId: e.id, status: "cancelled" }}
                          confirm="Cancel this event, revoke its tickets and notify registered students?"
                        >
                          Cancel
                        </ActionButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="Your next event starts here"
          description="Bring an idea to life with your first campus event."
          href={`/organizer/events/new?org=${org.id}`}
          action="Create event"
        />
      )}
    </>
  );
}
