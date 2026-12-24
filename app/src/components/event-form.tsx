"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Save, ArrowUpRight, ArrowLeft } from "lucide-react";
import { UploadField, perform } from "./actions";
import { dateValue } from "@/lib/time";
import type { EventRecord } from "@/lib/queries";
import { eventDescription } from "@/lib/event-copy";
import {
  categories as experienceCategories,
  categoryId,
} from "@/lib/categories";
import { Field } from "./growth-fields";
function localInput(value?: string) {
  if (!value) return "";
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(dateValue(value));
  return p.replace(" ", "T");
}
export function EventForm({
  organizationId,
  venues,
  categories,
  event,
}: {
  organizationId: string;
  venues: {
    id: string;
    name: string;
  }[];
  categories: string[];
  event?: EventRecord;
}) {
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage("");
    const status =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ||
      "draft";
    const fd = new FormData(e.currentTarget);
    const data = { ...Object.fromEntries(fd), organizationId, status };
    try {
      const result = await perform("save-event", {
        event: data,
        eventId: event?.id,
      });
      setMessage(result.message);
      if (result.redirect) router.push(result.redirect);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="event-form">
      <nav className="form-stepper" aria-label="Event sections">
        {[
          ["basic", "Basic Info"],
          ["logistics", "Logistics"],
          ["registration", "Registration"],
          ["review", "Review"],
        ].map(([key, label], i) => (
          <span key={key}>
            <i>{i + 1}</i>
            <a href={`#${key}`}>{label}</a>
          </span>
        ))}
      </nav>
      <section className="panel form-section" id="basic">
        <h2>Basic Information</h2>
        <div className="form-stack">
          <label className="field">
            Event title *
            <input
              name="title"
              minLength={5}
              maxLength={160}
              defaultValue={event?.title}
              placeholder="Give your event a memorable name"
              required
            />
          </label>
          <label className="field">
            Category *
            <select
              name="category"
              aria-label="Category *"
              required
              defaultValue={event ? categoryId(event.category) : ""}
            >
              <option value="" disabled>
                Select a category
              </option>
              {experienceCategories.map((c) => (
                <option key={c[0]} value={c[0]}>
                  {c[1]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Description *
            <textarea
              name="description"
              required
              minLength={20}
              maxLength={10000}
              defaultValue={eventDescription(event?.description)}
              rows={5}
              placeholder="What can attendees look forward to?"
            />
          </label>
          <div className="form-grid">
            <Field
              name="format"
              label="Activity format"
              value={event?.format || "Event"}
            />
            <Field
              name="skills"
              label="Skills explored (comma separated)"
              value={event?.skills ? (() => { try { return JSON.parse(event.skills).join(", "); } catch { return event.skills; } })() : ""}
            />
            <Field
              name="cost"
              label="Cost (INR)"
              type="number"
              value={event?.cost || 0}
            />
            <Field
              name="minutes"
              label="Commitment (minutes)"
              type="number"
              value={event?.minutes || 120}
            />
          </div>
          <UploadField
            name="posterUrl"
            label="Event cover image"
            initialValue={event?.poster_url || ""}
          />
        </div>
      </section>
      <section className="panel form-section" id="logistics">
        <h2>Logistics</h2>
        <div className="form-stack">
          <label className="field">
            Venue *
            <select
              name="venueId"
              aria-label="Venue *"
              required
              defaultValue={event?.venue_id || ""}
            >
              <option value="" disabled>
                Select a venue
              </option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              Starts at (IST) *
              <input
                name="startsAt"
                type="datetime-local"
                defaultValue={localInput(event?.starts_at)}
                required
              />
            </label>
            <label className="field">
              Ends at (IST) *
              <input
                name="endsAt"
                type="datetime-local"
                defaultValue={localInput(event?.ends_at)}
                required
              />
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              Capacity *
              <input
                type="number"
                name="capacity"
                min={1}
                max={100000}
                defaultValue={event?.capacity || 100}
                required
              />
            </label>
            <label className="field">
              Visibility
              <select
                name="visibility"
                defaultValue={event?.visibility || "public"}
              >
                <option value="public">All colleges</option>
                <option value="college">Our college only</option>
              </select>
            </label>
          </div>
        </div>
      </section>
      <section className="panel form-section" id="registration">
        <h2>Registration</h2>
        <div className="form-stack">
          <div className="form-grid">
            <label className="field">
              Registration opens (IST) *
              <input
                name="registrationOpensAt"
                type="datetime-local"
                defaultValue={localInput(event?.registration_opens_at)}
                required
              />
            </label>
            <label className="field">
              Registration closes (IST) *
              <input
                name="registrationClosesAt"
                type="datetime-local"
                defaultValue={localInput(event?.registration_closes_at)}
                required
              />
            </label>
          </div>
          <label className="field">
            What should attendees know?
            <textarea
              name="requirements"
              maxLength={1500}
              defaultValue={event?.requirements || ""}
              placeholder="What to bring, accessibility details, or other joining instructions"
              rows={3}
            />
          </label>
          <div className="form-grid">
            <label className="field">
              Eligible department
              <input
                name="department"
                maxLength={100}
                defaultValue={event?.department || ""}
                placeholder="Leave blank for all departments"
              />
              <small>Must match the student’s profile department.</small>
            </label>
            <label className="field">
              Minimum study year
              <select name="minYear" defaultValue={event?.min_year || ""}>
                <option value="">All study years</option>
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <option key={y} value={y}>
                    Year {y} and above
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>
      <section className="panel form-section" id="review">
        <h2>Ready to bring people together?</h2>
        <p className="muted small">
          All registrations are free. Review your dates, capacity and
          eligibility requirements before publishing. A draft is visible only to
          authorized organization staff.
        </p>
        {message && (
          <div
            className={`notice ${message === "Event saved." ? "success" : "error"}`}
            style={{ marginTop: 18 }}
            role="status"
          >
            {message}
          </div>
        )}
        <div className="form-footer">
          <Link
            className="text-link"
            href={`/organizer/events?org=${organizationId}`}
          >
            <ArrowLeft size={14} style={{ display: "inline" }} /> Back to events
          </Link>
          <div className="inline">
            <button
              className="btn secondary"
              name="intent"
              value="draft"
              disabled={pending}
            >
              {pending ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Save size={16} />
              )}{" "}
              Save draft
            </button>
            <button
              className="btn"
              name="intent"
              value="published"
              disabled={pending}
            >
              {pending ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <ArrowUpRight size={16} />
              )}{" "}
              {event?.status === "published"
                ? "Save published event"
                : "Publish event"}
            </button>
          </div>
        </div>
      </section>
    </form>
  );
}
