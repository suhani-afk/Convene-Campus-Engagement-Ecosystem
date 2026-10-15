import Link from "next/link";
import { Users, CalendarDays, Building2, ShieldCheck } from "lucide-react";
import { pageActor } from "@/lib/session";
import { adminData } from "@/lib/queries";
import { PageHeading, Stat, Badge } from "@/components/ui";
import { ActionButton } from "@/components/actions";
import { dateLabel, timeLabel } from "@/lib/time";
export const metadata = { title: "System Administration" };
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    page = Math.max(1, Math.floor(Number(p.page) || 1)),
    a = await adminData(actor, p.q || "", page);
  return (
    <>
      <PageHeading
        eyebrow="SYSTEM ADMINISTRATION"
        title="Platform Overview"
        description="A thoughtful, well-managed campus starts here."
      />
      <div className="stats-grid four">
        <Stat
          label="Authenticated accounts"
          value={a.counts.accounts}
          icon={<Users size={22} />}
        />
        <Stat
          label="Campus organizations"
          value={a.counts.organizations}
          icon={<Building2 size={22} />}
        />
        <Stat
          label="Total events"
          value={a.counts.events}
          icon={<CalendarDays size={22} />}
        />
        <Stat
          label="Registrations"
          value={a.counts.registrations}
          icon={<ShieldCheck size={22} />}
        />
      </div>
      <section className="admin-section" id="accounts">
        <div className="section-heading">
          <h2>Account Management</h2>
          <span className="muted small">{a.userTotal} matching accounts</span>
        </div>
        <form className="filter-bar" action="/admin#accounts">
          <input
            type="search"
            name="q"
            defaultValue={p.q}
            placeholder="Search account name or email"
            aria-label="Search accounts"
          />
          <button className="btn secondary compact">Search</button>
        </form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th>Access</th>
                <th>Status</th>
                <th>Manage</th>
              </tr>
            </thead>
            <tbody>
              {a.users.map((u) => (
                <tr key={String(u.id)}>
                  <td>
                    <span className="title-cell">
                      {String(u.display_name)}
                      {u.profile_id === actor.profileId ? " (you)" : ""}
                    </span>
                    <span className="small muted">{String(u.email)}</span>
                  </td>
                  <td>
                    {String(u.roles || "student")
                      .split(",")
                      .map((r) => (
                        <Badge key={r}>{r}</Badge>
                      ))}
                  </td>
                  <td>
                    <Badge tone={u.status === "active" ? "success" : "danger"}>
                      {String(u.status)}
                    </Badge>
                    <span className="small muted">
                      {u.email_verified ? "Email verified" : "Email unverified"}
                    </span>
                  </td>
                  <td>
                    {u.profile_id !== actor.profileId ? (
                      <div className="table-actions">
                        <ActionButton
                          className="btn secondary"
                          action="admin"
                          data={{
                            operation: "account",
                            userId: String(u.id),
                            status:
                              u.status === "active" ? "suspended" : "active",
                          }}
                          confirm={`${u.status === "active" ? "Suspend" : "Restore"} this account?`}
                        >
                          {u.status === "active" ? "Suspend" : "Restore"}
                        </ActionButton>
                        {["organizer", "admin"].map((role) => (
                          <ActionButton
                            key={role}
                            className="btn secondary"
                            action="admin"
                            data={{
                              operation: "account",
                              userId: String(u.id),
                              role,
                              grant: !String(u.roles).split(",").includes(role),
                            }}
                            confirm={`${String(u.roles).split(",").includes(role) ? "Revoke" : "Grant"} platform ${role} access for this account?`}
                          >
                            {String(u.roles).split(",").includes(role)
                              ? "Revoke"
                              : "Grant"}{" "}
                            {role}
                          </ActionButton>
                        ))}
                      </div>
                    ) : (
                      <span className="muted small">
                        A second administrator must change your access.
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {a.userTotal > 20 && (
          <div className="pagination">
            {page > 1 && (
              <Link
                className="btn secondary"
                href={`?q=${encodeURIComponent(p.q || "")}&page=${page - 1}#accounts`}
              >
                Previous
              </Link>
            )}
            <span>Page {page}</span>
            {page * 20 < a.userTotal && (
              <Link
                className="btn secondary"
                href={`?q=${encodeURIComponent(p.q || "")}&page=${page + 1}#accounts`}
              >
                Next
              </Link>
            )}
          </div>
        )}
      </section>
      <section className="admin-section" id="organizations">
        <div className="section-heading">
          <h2>Organization Approvals</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Organization</th>
                <th>College</th>
                <th>Approval</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {a.organizations.map((o) => (
                <tr key={String(o.id)}>
                  <td>
                    <span className="title-cell">{String(o.name)}</span>
                    <span className="small muted">
                      {String(o.category)}
                    </span>
                  </td>
                  <td>{String(o.college_name)}</td>
                  <td>
                    <Badge tone={o.is_approved === 1 ? "success" : ""}>
                      {o.is_approved === 1 ? "Approved" : "Pending"}
                    </Badge>
                  </td>
                  <td>
                    <ActionButton
                      className="btn secondary"
                      action="admin"
                      data={{
                        operation: "organization",
                        organizationId: String(o.id),
                        approved: o.is_approved !== 1,
                      }}
                      confirm={
                        o.is_approved === 1
                          ? "Revoke approval and hide this organization’s events?"
                          : "Approve this organization and enable its workspace?"
                      }
                    >
                      {o.is_approved === 1
                        ? "Revoke approval"
                        : "Approve organization"}
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-section" id="moderation">
        <div className="section-heading">
          <h2>Event Moderation</h2>
          <span className="small muted">
            Most recently updated events · up to 100
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Publication</th>
                <th>Moderation</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {a.events.map((e) => (
                <tr key={String(e.id)}>
                  <td>
                    <span className="title-cell">{String(e.title)}</span>
                    <span className="small muted">
                      {String(e.organization_name)}
                    </span>
                  </td>
                  <td>
                    <Badge>{String(e.status)}</Badge>
                  </td>
                  <td>
                    <Badge
                      tone={e.moderation === "blocked" ? "danger" : "success"}
                    >
                      {String(e.moderation)}
                    </Badge>
                  </td>
                  <td>
                    <ActionButton
                      className="btn secondary"
                      action="admin"
                      data={{
                        operation: "moderation",
                        eventId: String(e.id),
                        blocked: e.moderation !== "blocked",
                      }}
                      confirm={
                        e.moderation === "blocked"
                          ? "Restore public visibility where this event is otherwise eligible?"
                          : "Block public access and new registrations for this event?"
                      }
                    >
                      {e.moderation === "blocked"
                        ? "Restore event"
                        : "Block event"}
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-section" id="colleges">
        <div className="section-heading">
          <h2>Campus Network</h2>
        </div>
        <div className="three-columns">
          {a.colleges.map((c) => (
            <article className="panel cream" key={String(c.id)}>
              <h3 style={{ fontSize: 22 }}>{String(c.name)}</h3>
              <p className="small muted" style={{ marginTop: 8 }}>
                {String(c.city)}
              </p>
              <p className="small" style={{ marginTop: 15 }}>
                {String(c.organizations)} organizations · {String(c.profiles)}{" "}
                profiles
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="admin-section panel" id="audit">
        <div className="section-heading">
          <h2>Administrative Activity</h2>
          <span className="small muted">Latest 30 audit entries</span>
        </div>
        <div className="audit-list">
          {a.logs.map((log) => (
            <article className="audit-item" key={String(log.id)}>
              <strong>{String(log.action)}</strong>
              <p>
                {String(log.display_name || "System")} ·{" "}
                {String(log.entity_type)} · {dateLabel(String(log.created_at))}{" "}
                at {timeLabel(String(log.created_at))}
              </p>
              {log.details && <p>{String(log.details)}</p>}
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
