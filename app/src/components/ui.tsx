import Link from "next/link";
import {
  CalendarDays,
  ArrowRight,
  MapPin,
  Clock,
  CalendarSearch,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { dateLabel, timeLabel, registrationState } from "@/lib/time";
import type { EventRecord } from "@/lib/queries";
import { eventDescription } from "@/lib/event-copy";
import { categoryLabel } from "@/lib/categories";
export function Logo() {
  return (
    <Link href="/events" className="logo" aria-label="Convene home">
      Convene<span className="logo-period">.</span>
    </Link>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="subtitle">{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function Badge({
  children,
  tone = "",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function EmptyState({
  title = "Nothing here yet",
  description = "Your next campus experience is waiting to be discovered.",
  href = "/events",
  action = "Discover events",
  icon = true,
}: {
  title?: string;
  description?: string;
  href?: string;
  action?: string;
  icon?: boolean;
}) {
  return (
    <div className="empty-state">
      {icon && (
        <div className="empty-icon">
          <CalendarSearch size={34} strokeWidth={1.4} />
        </div>
      )}
      <h3>{title}</h3>
      <p>{description}</p>
      {href && (
        <Link className="btn secondary" href={href}>
          {action}
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="stat panel">
      <div className="stat-icon">{icon || <Sparkles size={21} />}</div>
      <p className="eyebrow">{label}</p>
      <strong>{value}</strong>
      {detail && <p className="muted small">{detail}</p>}
    </div>
  );
}
export function DateTile({ date }: { date: string }) {
  return (
    <div className="date-tile">
      <span>{dateLabel(date, { month: "short" })}</span>
      <strong>{dateLabel(date, { day: "2-digit" })}</strong>
    </div>
  );
}
export function EventImage({
  event,
  className = "",
}: {
  event: Pick<EventRecord, "category" | "poster_url" | "title">;
  className?: string;
}) {
  const fallback =
    event.category.toLowerCase().includes("cultur") ||
    event.category.toLowerCase().includes("art")
      ? "/design/discover_events-3.webp"
      : event.category.toLowerCase().includes("sport") ||
          event.category.toLowerCase().includes("social")
        ? "/design/discover_events-1.webp"
        : event.category.toLowerCase().includes("volunt")
          ? "/design/discover_events-4.webp"
          : event.category.toLowerCase().includes("hack") ||
              event.category.toLowerCase().includes("tech")
            ? "/design/discover_events-2.webp"
            : "/design/discover_events-0.webp";
  const source =
    event.poster_url?.startsWith("/api/uploads/") ||
    /^\/growth-covers\/[a-z0-9-]+\.webp$/.test(event.poster_url || "")
      ? event.poster_url
      : fallback;
  return (
    <img
      src={source || fallback}
      alt={
        event.poster_url
          ? `${event.title} poster`
          : `${event.title} event image`
      }
      className={`event-image ${className}`}
      loading="lazy"
    />
  );
}
export function EventCard({ event }: { event: EventRecord }) {
  const state = registrationState(event, event.confirmed_count);
  return (
    <article className="event-card">
      <Link
        className="event-card-image"
        href={`/events/${event.id}`}
        tabIndex={-1}
        aria-hidden="true"
      >
        <EventImage event={event} />
        <DateTile date={event.starts_at} />
      </Link>
      <div className="event-card-body">
        <div className="inline wrap">
          <Badge>{categoryLabel(event.category)}</Badge>
          <span className="meta">
            <Clock size={14} />
            {timeLabel(event.starts_at)}
          </span>
        </div>
        <h3>
          <Link href={`/events/${event.id}`}>{event.title}</Link>
        </h3>
        <p className="clamp-2">{eventDescription(event.description)}</p>
        <div className="card-foot">
          <span className="meta">
            <MapPin size={15} />
            {event.venue_name || "Venue to be confirmed"}
          </span>
          <Link
            className="circle-link"
            href={`/events/${event.id}`}
            aria-label={`View ${event.title}`}
          >
            <ArrowRight size={17} />
          </Link>
        </div>
        <div className="event-card-state">
          <span className={state === "Registration open" ? "positive" : ""}>
            {state}
          </span>
          <span>
            {Math.max(0, event.capacity - event.confirmed_count)} seats left
          </span>
        </div>
      </div>
    </article>
  );
}
export function SectionHeading({
  title,
  href,
  label = "View all",
}: {
  title: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {href && (
        <Link className="inline text-link" href={href}>
          {label}
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}
export function Breadcrumb({
  items,
}: {
  items: {
    label: string;
    href?: string;
  }[];
}) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {items.map((x, i) => (
        <span key={i}>
          {i > 0 && <ChevronRight size={13} />}{" "}
          {x.href ? <Link href={x.href}>{x.label}</Link> : x.label}
        </span>
      ))}
    </nav>
  );
}
export function Notice({
  children,
  tone = "",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <div className={`notice ${tone}`}>{children}</div>;
}
