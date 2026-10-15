import Link from "next/link";
import { Ticket, CalendarDays, MapPin } from "lucide-react";
import { pageActor } from "@/lib/session";
import { personalRegistrations } from "@/lib/queries";
import { dateLabel, timeLabel, epoch } from "@/lib/time";
import { PageHeading, Badge, EmptyState, EventImage } from "@/components/ui";
import { ActionButton } from "@/components/actions";
export const metadata = { title: "My Events" };
export default async function MyEvents({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
  }>;
}) {
  const { tab = "upcoming" } = await searchParams,
    actor = await pageActor();
  const all = await personalRegistrations(actor);
  const rows = all.filter((r) =>
    tab === "cancelled"
      ? r.status === "cancelled" || r.event_status === "cancelled"
      : tab === "past"
        ? r.status !== "cancelled" &&
          r.event_status !== "cancelled" &&
          (r.event_status === "completed" || epoch(r.ends_at) < Date.now())
        : r.status !== "cancelled" &&
          r.event_status !== "cancelled" &&
          r.event_status !== "completed" &&
          epoch(r.ends_at) >= Date.now(),
  );
  return (
    <>
      <PageHeading
        title="My Events"
        description="Your experiences, all in one place. Keep track of what’s next and where you’ve been."
      />
      <div className="chip-row">
        {[
          ["upcoming", "Upcoming"],
          ["past", "Past Events"],
          ["cancelled", "Cancelled"],
        ].map(([key, label]) => (
          <Link
            className={`chip ${tab === key ? "selected" : ""}`}
            key={key}
            href={`/my-events?tab=${key}`}
          >
            {label}
          </Link>
        ))}
      </div>
      {rows.length ? (
        rows.map((r) => (
          <article className="panel event-list-card" key={r.id}>
            <EventImage
              event={{
                title: r.title,
                category: r.category,
                poster_url: r.poster_url,
              }}
            />
            <div>
              <div className="inline wrap">
                <Badge>{r.category}</Badge>
                <Badge tone={r.status === "cancelled" ? "danger" : "success"}>
                  {r.checked_in_at ? "Attended" : r.status}
                </Badge>
              </div>
              <h3>
                <Link href={`/events/${r.event_id}`}>{r.title}</Link>
              </h3>
              <p className="meta">
                <CalendarDays size={15} />
                {dateLabel(r.starts_at)} · {timeLabel(r.starts_at)}
              </p>
              <p className="meta" style={{ display: "flex", marginTop: 6 }}>
                <MapPin size={15} />
                {r.venue_name} · {r.organization_name}
              </p>
            </div>
            <div className="card-actions">
              {r.ticket_id && (
                <Link className="btn compact" href={`/tickets/${r.ticket_id}`}>
                  <Ticket size={16} /> View ticket
                </Link>
              )}
              {tab === "upcoming" &&
                r.status === "confirmed" &&
                !r.checked_in_at &&
                epoch(r.starts_at) > Date.now() && (
                  <ActionButton
                    className="text-button small"
                    action="cancel-registration"
                    data={{ registrationId: r.id }}
                    confirm="Cancel this registration and revoke its ticket?"
                  >
                    Cancel registration
                  </ActionButton>
                )}
            </div>
          </article>
        ))
      ) : (
        <EmptyState
          title={
            tab === "upcoming"
              ? "Your next chapter starts here"
              : tab === "past"
                ? "Your story is still unfolding"
                : "No cancelled events"
          }
          description={
            tab === "upcoming"
              ? "Discover an event that sparks your curiosity and reserve your place."
              : "Your event history will appear here as you take part in campus life."
          }
        />
      )}
    </>
  );
}
