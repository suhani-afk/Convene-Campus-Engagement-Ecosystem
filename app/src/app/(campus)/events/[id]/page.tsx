import Link from "next/link";
import { categoryLabel } from "@/lib/categories";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  Clock,
  MapPin,
  Users,
  ArrowRight,
  Building2,
  ShieldCheck,
} from "lucide-react";
import { eventDetails, personalRegistrations } from "@/lib/queries";
import { currentActor } from "@/lib/session";
import { dateLabel, timeLabel, registrationState } from "@/lib/time";
import { Breadcrumb, EventImage, Badge, Notice } from "@/components/ui";
import { ActionButton } from "@/components/actions";
import { TrackEventView } from "@/components/view-event";
import { eventDescription } from "@/lib/event-copy";
export default async function EventDetails({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  const { id } = await params,
    actor = await currentActor();
  const event = await eventDetails(id, actor);
  if (!event) notFound();
  const registration = actor
    ? (await personalRegistrations(actor)).find(
        (r) => r.event_id === id && r.status === "confirmed",
      )
    : null;
  const state = registrationState(event, event.confirmed_count),
    open = state === "Registration open";
  return (
    <>
      {actor && <TrackEventView eventId={id} />}
      <Breadcrumb
        items={[
          { label: "Explore", href: "/events" },
          {
            label: categoryLabel(event.category),
            href: `/events?category=${encodeURIComponent(event.category)}`,
          },
          { label: "Event details" },
        ]}
      />
      <section className="detail-hero">
        <EventImage event={event} />
        <div className="detail-hero-content">
          <div className="inline">
            <Badge tone="wine">{categoryLabel(event.category)}</Badge>
          </div>
          <h1>{event.title}</h1>
          <p>
            Hosted by {event.organization_name} · {event.college_name}
          </p>
        </div>
      </section>
      <div className="detail-columns">
        <div className="stack">
          <section className="panel">
            <h2>About the Event</h2>
            <p className="prose">{eventDescription(event.description)}</p>
            {event.requirements && (
              <>
                <hr className="rule" />
                <h3>Before you join</h3>
                <p className="prose" style={{ marginTop: 10 }}>
                  {event.requirements}
                </p>
              </>
            )}
            {(event.department || event.min_year) && (
              <Notice>
                Eligibility: {event.department || "All departments"}
                {event.min_year ? `, year ${event.min_year} and above` : ""}.
              </Notice>
            )}
          </section>
          <section className="panel">
            <h2>Your day, planned.</h2>
            <div className="info-list">
              <div>
                <CalendarDays size={21} />
                <div>
                  <strong>{dateLabel(event.starts_at)}</strong>
                  <p>
                    {timeLabel(event.starts_at)} – {timeLabel(event.ends_at)} ·
                    India Standard Time
                  </p>
                </div>
              </div>
              <div>
                <MapPin size={21} />
                <div>
                  <strong>{event.venue_name || "Venue to be announced"}</strong>
                  <p>
                    {event.location} · {event.college_name}
                  </p>
                </div>
              </div>
              <div>
                <Building2 size={21} />
                <div>
                  <strong>{event.organization_name}</strong>
                  <p>
                    {event.visibility === "college"
                      ? "Open to students at this college"
                      : "Open to students across colleges"}
                  </p>
                </div>
              </div>
            </div>
          </section>
          <section className="panel cream">
            <div className="inline">
              <ShieldCheck size={20} color="#c9a66b" />
              <h3>A space for everyone.</h3>
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>
              Bring your curiosity, respect your fellow attendees, and follow
              the host’s campus guidelines.
            </p>
          </section>
        </div>
        <aside className="stack sticky-card">
          <section className="panel">
            <span className="price">
              Free<small>General admission</small>
            </span>
            <div className="info-list">
              <div>
                <CalendarDays size={19} />
                <div>
                  <strong>{dateLabel(event.starts_at)}</strong>
                  <p>{timeLabel(event.starts_at)}</p>
                </div>
              </div>
              <div>
                <MapPin size={19} />
                <div>
                  <strong>{event.venue_name}</strong>
                  <p>{event.college_name}</p>
                </div>
              </div>
            </div>
            <div className="inline" style={{ justifyContent: "space-between" }}>
              <span className="small muted">{state}</span>
              <span className="small">
                {Math.max(0, event.capacity - event.confirmed_count)} places
                left
              </span>
            </div>
            <div className="progress">
              <span
                style={{
                  width: `${Math.min(100, (event.confirmed_count / event.capacity) * 100)}%`,
                }}
              />
            </div>
            <p className="small muted" style={{ marginBottom: 22 }}>
              {event.confirmed_count} / {event.capacity} places reserved
            </p>
            <div className="full-width">
              {registration?.ticket_id ? (
                <Link
                  className="btn full-width"
                  href={`/tickets/${registration.ticket_id}`}
                >
                  View your ticket <ArrowRight size={16} />
                </Link>
              ) : actor ? (
                <ActionButton
                  action="register-event"
                  data={{ eventId: id }}
                  disabled={!open}
                >
                  Register for event <ArrowRight size={16} />
                </ActionButton>
              ) : (
                <Link className="btn full-width" href="/login">
                  Sign in to register <ArrowRight size={16} />
                </Link>
              )}
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              Registration closes {dateLabel(event.registration_closes_at)} at{" "}
              {timeLabel(event.registration_closes_at)}.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
