import Link from "next/link";
import {
  Plus,
  Ticket,
  CalendarDays,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Bell,
} from "lucide-react";
import { pageActor } from "@/lib/session";
import { eventDescription } from "@/lib/event-copy";
import { RecentDiscoveries } from "@/components/recent-discoveries";
import {
  personalRegistrations,
  discoverEvents,
  notificationsData,
} from "@/lib/queries";
import { dateLabel, timeLabel, epoch } from "@/lib/time";
import {
  EventCard,
  EventImage,
  PageHeading,
  SectionHeading,
  EmptyState,
  DateTile,
  Notice,
} from "@/components/ui";
export const metadata = { title: "Student Dashboard" };
export default async function Dashboard() {
  const actor = await pageActor();
  const [registrations, recommendations, notifications] = await Promise.all([
    personalRegistrations(actor),
    discoverEvents({ sort: "popular" }, actor),
    notificationsData(actor),
  ]);
  const upcoming = registrations
    .filter(
      (r) =>
        r.status === "confirmed" &&
        r.event_status === "published" &&
        epoch(r.ends_at) >= Date.now(),
    )
    .sort((a, b) => epoch(a.starts_at) - epoch(b.starts_at));
  const next = upcoming[0],
    featured = next
      ? recommendations.events.find((e) => e.id === next.event_id)
      : recommendations.events[0];
  const attended = registrations.filter((r) => r.checked_in_at).length;
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return (
    <>
      <PageHeading
        eyebrow="STUDENT DASHBOARD"
        title={`Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, ${actor.name.split(" ")[0]}.`}
        description="A little curiosity can lead to something great."
      >
        <Link className="btn" href="/events">
          <Plus size={18} /> Discover Events
        </Link>
      </PageHeading>
      <div className="dashboard-top">
        {featured ? (
          <article className="panel feature-event">
            <div>
              <span className="badge">
                {next ? "Up next" : "Recommended for you"}
              </span>
              <h2>{featured.title}</h2>
              <p className="clamp-2">
                {eventDescription(featured.description)}
              </p>
              <div className="meta">
                <CalendarDays size={17} />
                {dateLabel(featured.starts_at)} ·{" "}
                {timeLabel(featured.starts_at)}
              </div>
              <div className="inline">
                <Link className="btn compact" href={`/events/${featured.id}`}>
                  View details
                </Link>
                {next?.ticket_id ? (
                  <Link
                    className="btn compact secondary"
                    href={`/tickets/${next.ticket_id}`}
                  >
                    View ticket
                  </Link>
                ) : (
                  <span className="meta">
                    <MapPin size={15} />
                    {featured.venue_name}
                  </span>
                )}
              </div>
            </div>
            <EventImage event={featured} />
          </article>
        ) : (
          <div className="panel">
            <EmptyState title="Your next experience awaits" />
          </div>
        )}
        <section className="panel">
          <h2>Your Impact</h2>
          <div className="impact-list">
            <div className="impact-item">
              <Ticket size={26} strokeWidth={1.5} />
              <div>
                <p>Upcoming experiences</p>
                <strong>{upcoming.length}</strong>
              </div>
            </div>
            <div className="impact-item">
              <CheckCircle2 size={26} strokeWidth={1.5} />
              <div>
                <p>Events attended</p>
                <strong>{attended}</strong>
              </div>
            </div>
          </div>
          <p className="source-note">
            Your impact reflects your own registrations and recorded attendance.
          </p>
        </section>
      </div>
      <div className="two-columns">
        <section className="panel">
          <SectionHeading title="Recent Registrations" href="/my-events" />
          {registrations.length ? (
            registrations.slice(0, 3).map((r) => (
              <div className="list-row" key={r.id}>
                <DateTile date={r.starts_at} />
                <div>
                  <h3>{r.title}</h3>
                  <p>
                    {r.venue_name} · {r.status}
                  </p>
                </div>
                {r.ticket_id && (
                  <Link
                    className="circle-link row-end"
                    href={`/tickets/${r.ticket_id}`}
                    aria-label={`View ticket for ${r.title}`}
                  >
                    <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            ))
          ) : (
            <EmptyState
              title="A blank page, a new beginning"
              description="Register for your first event and it will appear here."
              icon={false}
            />
          )}
        </section>
        <section className="panel">
          <SectionHeading title="Schedule Overview" />
          {upcoming.length ? (
            <div className="schedule-list">
              {upcoming.slice(0, 3).map((r) => (
                <div className="list-row" key={r.id}>
                  <DateTile date={r.starts_at} />
                  <div>
                    <h3>{r.title}</h3>
                    <p>
                      {timeLabel(r.starts_at)} · {r.venue_name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your calendar is open"
              description="Make time for something you’re curious about."
              icon={false}
            />
          )}
        </section>
      </div>
      <section className="spacer">
        <SectionHeading
          title="Trending on Campus"
          href="/events?sort=popular"
        />
        <div className="event-grid">
          {recommendations.events.slice(0, 3).map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </section>
      <RecentDiscoveries actor={actor} />
      {notifications.length > 0 && (
        <section className="panel spacer">
          <SectionHeading title="Your latest updates" href="/notifications" />
          {notifications.slice(0, 3).map((n) => (
            <div className="list-row" key={n.id}>
              <Bell size={20} color="#c9a66b" />
              <div>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
              </div>
              <span className="small muted row-end">
                {dateLabel(n.created_at)}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
