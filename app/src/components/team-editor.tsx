"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { perform, ActionButton } from "./actions";
type Member = {
  id: string;
  role: string;
  display_name: string;
  email: string;
  is_demo: number;
  user_id: string;
  permissions: {
    permission: string;
    allowed: number;
  }[];
};
const defaults: Record<string, string[]> = {
  manager: ["events", "registrations", "attendance", "analytics"],
  editor: ["events"],
  viewer: ["analytics"],
};
export function TeamEditor({
  member,
  organizationId,
  self,
}: {
  member: Member;
  organizationId: string;
  self: boolean;
}) {
  const [role, setRole] = useState(member.role),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    router = useRouter();
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMessage("");
    const fd = new FormData(e.currentTarget),
      permissions = Object.fromEntries(
        ["events", "registrations", "attendance", "analytics"].map((p) => [
          p,
          fd.get(p) === "on",
        ]),
      );
    try {
      const r = await perform("team", {
        organizationId,
        memberId: member.id,
        role,
        permissions,
      });
      setMessage(r.message);
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setPending(false);
    }
  }
  const locked = member.role === "owner" || self;
  return (
    <article className="team-card">
      <div className="team-card-head">
        <span className="avatar">{member.display_name.slice(0, 1)}</span>
        <div>
          <h3>
            {member.display_name}
            {self ? " (you)" : ""}
          </h3>
          <p>{member.email}</p>
          {member.is_demo === 1 && (
            <p>No login account</p>
          )}
        </div>
      </div>
      {locked ? (
        <>
          <span className="badge">{member.role}</span>
          <p className="small muted" style={{ marginTop: 15 }}>
            Owner and self access cannot be changed here.
          </p>
        </>
      ) : (
        <form className="form-stack" onSubmit={save}>
          <label className="field">
            Organization role
            <select
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="manager">Manager</option>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
          </label>
          <div className="form-stack" key={role} style={{ gap: 9 }}>
            {[
              ["events", "Manage events"],
              ["registrations", "View registrations"],
              ["attendance", "Check attendance"],
              ["analytics", "View analytics"],
            ].map(([p, label]) => {
              const override = member.permissions.find(
                (x) => x.permission === p,
              );
              return (
                <label className="check-label small" key={p}>
                  <input
                    name={p}
                    type="checkbox"
                    defaultChecked={
                      role === member.role && override
                        ? Boolean(override.allowed)
                        : defaults[role]?.includes(p)
                    }
                  />
                  {label}
                </label>
              );
            })}
          </div>
          {message && (
            <p className="small" role="status">
              {message}
            </p>
          )}
          <div className="inline wrap">
            <button className="btn compact secondary" disabled={pending}>
              {pending ? "Saving…" : "Save access"}
            </button>
            <ActionButton
              action="team"
              className="text-button small"
              data={{ organizationId, memberId: member.id, role, remove: true }}
              confirm={`Remove ${member.display_name} from this organization?`}
            >
              Remove
            </ActionButton>
          </div>
        </form>
      )}
    </article>
  );
}
