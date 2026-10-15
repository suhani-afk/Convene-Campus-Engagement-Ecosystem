import Link from "next/link";
type Org = {
  id: string;
  name: string;
  is_approved: number;
  is_demo: number;
  college_name: string;
  permissions: string[];
};
export function OrganizationSwitch({
  organizations,
  current,
  path = "/organizer",
}: {
  organizations: Org[];
  current: Org;
  path?: string;
}) {
  return (
    <form action={path} className="org-switch">
      <span>WORKSPACE</span>
      <select
        aria-label="Select organization"
        name="org"
        defaultValue={current.id}
      >
        {organizations
          .filter((o) => o.is_approved === 1)
          .map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
      </select>
      <button className="btn secondary">Switch</button>
      <span className="muted">{current.college_name}</span>
      <div
        className="inline wrap"
        style={{
          width: "100%",
          borderTop: "1px solid #eee7e1",
          paddingTop: 10,
          marginTop: 4,
          gap: 18,
        }}
      >
        {[
          ["analytics", "Overview", ""],
          ["events", "Events", "/events"],
          ["registrations", "Participants", "/registrations"],
          ["analytics", "Analytics", "/analytics"],
          ["team", "Team", "/team"],
        ]
          .filter(([p]) => current.permissions.includes(p))
          .map(([, label, suffix]) => (
            <Link
              className="text-link"
              style={{ fontSize: 11 }}
              key={label}
              href={`/organizer${suffix}?org=${current.id}`}
            >
              {label}
            </Link>
          ))}
      </div>
    </form>
  );
}
