import Link from "next/link";
import {
  Settings,
  GraduationCap,
  Ticket,
  CheckCircle2,
  CalendarDays,
} from "lucide-react";
import { pageActor } from "@/lib/session";
import { profileData, personalRegistrations } from "@/lib/queries";
import { dateLabel } from "@/lib/time";
import {
  PageHeading,
  Stat,
  SectionHeading,
  EmptyState,
  Badge,
} from "@/components/ui";
import { ApiForm, UploadField } from "@/components/actions";
export const metadata = { title: "Student Profile" };
export default async function Profile() {
  const actor = await pageActor(),
    [profile, registrations] = await Promise.all([
      profileData(actor),
      personalRegistrations(actor),
    ]);
  return (
    <>
      <div className="profile-banner">
        <div className="profile-avatar">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="Your profile" />
          ) : (
            actor.name.slice(0, 1)
          )}
        </div>
        <div>
          <p className="eyebrow">YOUR CAMPUS IDENTITY</p>
          <h1>{actor.name}</h1>
          <p>
            {profile.department || "Student"} ·{" "}
            {profile.colleges?.name || "College not yet assigned"}
          </p>
          <p>{actor.email}</p>
        </div>
        <Link className="btn secondary" href="/settings">
          <Settings size={16} /> Account settings
        </Link>
      </div>
      <div className="stats-grid">
        <Stat
          label="Registrations"
          value={registrations.filter((r) => r.status === "confirmed").length}
          icon={<Ticket size={21} />}
        />
        <Stat
          label="Events attended"
          value={registrations.filter((r) => r.checked_in_at).length}
          icon={<CheckCircle2 size={21} />}
        />
        <Stat
          label="Member since"
          value={dateLabel(profile.created_at, {
            month: "short",
            year: "numeric",
          })}
          icon={<GraduationCap size={21} />}
        />
      </div>
      <div className="two-columns">
        <section className="panel">
          <SectionHeading title="Personal Information" />
          <ApiForm
            action="profile"
            initial={{ avatarUrl: profile.avatar_url || "" }}
          >
            <label className="field">
              Display name
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={actor.name}
              />
            </label>
            <div className="form-grid">
              <label className="field">
                Department
                <input
                  name="department"
                  maxLength={100}
                  defaultValue={profile.department || ""}
                  placeholder="e.g. Computer Science"
                />
              </label>
              <label className="field">
                Study year
                <select name="studyYear" defaultValue={profile.study_year || 1}>
                  {[1, 2, 3, 4, 5, 6].map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <UploadField
              name="avatarUrl"
              label="Profile image"
              initialValue={profile.avatar_url || ""}
            />
            <p className="small muted">
              Email and college are account identifiers. Contact a trusted
              campus administrator if they need correction.
            </p>
          </ApiForm>
        </section>
        <section className="panel">
          <SectionHeading title="Your Experiences" href="/my-events" />
          {registrations.some((r) => r.checked_in_at) ? (
            registrations
              .filter((r) => r.checked_in_at)
              .slice(0, 5)
              .map((r) => (
                <div className="list-row" key={r.id}>
                  <CheckCircle2 size={24} color="#c9a66b" />
                  <div>
                    <h3>{r.title}</h3>
                    <p>
                      {dateLabel(r.starts_at)} · {r.organization_name}
                    </p>
                  </div>
                  <Badge tone="success">Attended</Badge>
                </div>
              ))
          ) : (
            <EmptyState
              title="Build your campus story"
              description="Your recorded event attendance will appear here. Take the first step and join an event."
            />
          )}
        </section>
      </div>
    </>
  );
}
