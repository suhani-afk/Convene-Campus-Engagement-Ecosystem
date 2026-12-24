import Link from "next/link";
import { Download, Users, ScanLine } from "lucide-react";
import { pageActor } from "@/lib/session";
import {
  organizationContext,
  organizationEvents,
  eventParticipants,
} from "@/lib/queries";
import { PageHeading, Badge, EmptyState, Stat, Notice } from "@/components/ui";
import { OrganizationSwitch } from "@/components/organization-switch";
import { CheckInForm } from "@/components/check-in";
import { FeedbackForm } from "@/components/growth-detail";
import { dateLabel, timeLabel } from "@/lib/time";
export const metadata = { title: "Registration Management" };
export default async function Participants({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org, organizations } = await organizationContext(
      actor,
      p.org,
      "registrations",
    ),
    events = await organizationEvents(actor, org.id, "registrations");
  const selected =
      events.find((e) => e.id === p.event) || (p.event ? null : events[0]),
    page = Math.max(1, Math.floor(Number(p.page) || 1));
  const result = selected
    ? await eventParticipants(
        actor,
        selected.id,
        p.q || "",
        p.status || "",
        page,
      )
    : null;
  const exportQuery = new URLSearchParams({
    event: selected?.id || "",
    q: p.q || "",
    status: p.status || "",
  });
  return (
    <>
      <PageHeading
        title="Registration Management"
        description="A great experience starts with knowing who’s joining."
      >
        {selected && (
          <a className="btn secondary" href={`/api/exports?${exportQuery}`}>
            <Download size={16} /> Export CSV
          </a>
        )}
      </PageHeading>
      <OrganizationSwitch
        organizations={organizations}
        current={org}
        path="/organizer/registrations"
      />
      <form className="filter-bar" action="/organizer/registrations">
        <input type="hidden" name="org" value={org.id} />
        <select
          name="event"
          aria-label="Select event"
          defaultValue={selected?.id || ""}
        >
          {events.map((e) => (
            <option value={e.id} key={e.id}>
              {e.title}
            </option>
          ))}
        </select>
        <input
          type="search"
          name="q"
          defaultValue={p.q}
          placeholder="Search name or email"
          aria-label="Search participants"
        />
        <select
          name="status"
          defaultValue={p.status || ""}
          aria-label="Registration status"
        >
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
          <option value="waitlisted">Waitlisted</option>
        </select>
        <button className="btn compact secondary">Apply filters</button>
      </form>
      {selected && (
        <div
          className="inline wrap"
          style={{ justifyContent: "space-between", margin: "23px 0" }}
        >
          <div>
            <h2 style={{ fontSize: 24 }}>{selected.title}</h2>
            <p className="small muted" style={{ marginTop: 5 }}>
              {selected.confirmed_count} of {selected.capacity} places reserved
              · {Math.max(0, selected.capacity - selected.confirmed_count)}{" "}
              remaining
            </p>
          </div>
          <Badge>{result?.total || 0} matching participants</Badge>
        </div>
      )}
      {result?.rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Participant</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="title-cell">{r.display_name}</span>
                    <span className="small muted">{r.email}</span>
                  </td>
                  <td>
                    <Badge
                      tone={
                        r.status === "confirmed"
                          ? "success"
                          : r.status === "cancelled"
                            ? "danger"
                            : ""
                      }
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td>
                    {dateLabel(r.registered_at)}
                    <span className="small muted">
                      {timeLabel(r.registered_at)}
                    </span>
                  </td>
                  <td>
                    {r.checked_in_at ? (
                      <Badge tone="success">Checked in</Badge>
                    ) : (
                      <span className="muted small">Not checked in</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No registrations found"
          description="Participants will appear here when they register for your selected event."
          href=""
        />
      )}
      {result && result.pages > 1 && (
        <nav className="pagination">
          {page > 1 && (
            <Link
              className="btn secondary"
              href={`?${new URLSearchParams({ ...p, org: org.id, page: String(page - 1) })}`}
            >
              Previous
            </Link>
          )}
          <span>
            Page {page} of {result.pages}
          </span>
          {page < result.pages && (
            <Link
              className="btn secondary"
              href={`?${new URLSearchParams({ ...p, org: org.id, page: String(page + 1) })}`}
            >
              Next
            </Link>
          )}
        </nav>
      )}
      {selected &&
        org.permissions.includes("events") &&
        result?.rows.some(
          (r) => r.checked_in_at && !r.is_demo && r.user_id !== actor.profileId,
        ) && (
          <details className="panel spacer">
            <summary>Give feedback to an attendee</summary>
            <FeedbackForm
              type="event"
              id={selected.id}
              current={actor.profileId}
              people={result.rows
                .filter((r) => r.checked_in_at && !r.is_demo)
                .map((r) => ({
                  id: String(r.user_id),
                  name: String(r.display_name),
                }))}
            />
          </details>
        )}
      {selected && org.permissions.includes("attendance") && (
        <section className="panel spacer" style={{ maxWidth: 750 }}>
          <div className="section-heading">
            <h2>Welcome them in.</h2>
            <ScanLine size={24} color="#c9a66b" />
          </div>
          <p className="muted small" style={{ marginBottom: 22 }}>
            Verify tickets for {selected.title}.
          </p>
          <CheckInForm eventId={selected.id} />
        </section>
      )}
    </>
  );
}
