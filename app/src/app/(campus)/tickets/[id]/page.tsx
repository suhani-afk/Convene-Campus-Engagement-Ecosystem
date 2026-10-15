import Link from "next/link";
import { Check, Download, CalendarPlus, ArrowLeft, Ticket } from "lucide-react";
import { pageActor } from "@/lib/session";
import { ownedTicket } from "@/lib/registrations";
import { dateLabel, timeLabel } from "@/lib/time";
import { Badge, Notice } from "@/components/ui";
import { PrintTicket } from "@/components/actions";
export const metadata = {
  title: "Your Ticket",
  robots: { index: false, follow: false },
};
export default async function TicketPage({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  const { id } = await params,
    actor = await pageActor(),
    t = await ownedTicket(actor, id);
  const valid =
    t.registration_status === "confirmed" &&
    !t.revoked_at &&
    t.event_status !== "cancelled";
  return (
    <div className="ticket-page">
      <div className="ticket-success">
        {valid ? <Check size={26} /> : <Ticket size={26} />}
      </div>
      <h1>
        {t.checked_in_at
          ? "You were part of it."
          : valid
            ? "You’re registered!"
            : "Your registration"}
      </h1>
      <p className="subtitle">
        {valid
          ? "A new experience is on your calendar. Here’s your ticket."
          : "This ticket has been cancelled and cannot be used for entry."}
      </p>
      <article className="ticket">
        <div className="ticket-top">
          <div className="inline" style={{ justifyContent: "space-between" }}>
            <span className="logo" style={{ fontSize: 23 }}>
              Convene.
            </span>
            <Badge tone={valid ? "success" : "danger"}>
              {t.checked_in_at
                ? "Checked in"
                : valid
                  ? "Confirmed"
                  : "Cancelled"}
            </Badge>
          </div>
          <h2>{String(t.title)}</h2>
          <p className="small muted">Hosted by {String(t.organization_name)}</p>
        </div>
        <div className="ticket-body">
          <dl>
            <div>
              <dt>Attendee</dt>
              <dd>{actor.name}</dd>
            </div>
            <div>
              <dt>Admission</dt>
              <dd>General · Free</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{dateLabel(String(t.starts_at))}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{timeLabel(String(t.starts_at))} IST</dd>
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <dt>Venue</dt>
              <dd>
                {String(t.venue_name || "To be announced")} ·{" "}
                {String(t.location || "")}
              </dd>
            </div>
          </dl>
          <div className="ticket-qr">
            {valid && t.credential ? (
              <>
                <img
                  src={`/api/tickets/${id}/qr`}
                  alt="Private ticket QR code for authorized event staff"
                />
                <p>
                  Present this code at the venue.
                  <br />
                  Keep your ticket private.
                </p>
              </>
            ) : (
              <Notice>
                {valid
                  ? "QR credential unavailable. Contact the organizer."
                  : "This QR ticket has been revoked."}
              </Notice>
            )}
          </div>
        </div>
        <div className="ticket-footer">
          <span>Ticket reference · {id.slice(0, 8).toUpperCase()}</span>
          <span>
            {t.checked_in_at
              ? `Checked in ${dateLabel(String(t.checked_in_at))}`
              : "One ticket. One campus experience."}
          </span>
        </div>
      </article>
      <div className="ticket-buttons">
        <PrintTicket />
        {valid && t.credential && (
          <a
            className="btn secondary"
            href={`/api/tickets/${id}/qr?download=1`}
          >
            <Download size={16} /> Download QR
          </a>
        )}
        <a className="btn secondary" href={`/api/tickets/${id}/calendar`}>
          <CalendarPlus size={16} /> Add to calendar
        </a>
      </div>
      <Link
        href="/my-events"
        className="text-link inline"
        style={{ justifyContent: "center" }}
      >
        <ArrowLeft size={15} /> Back to my events
      </Link>
    </div>
  );
}
