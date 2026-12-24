import Link from "next/link";
import { categories, categoryLabel } from "@/lib/categories";
import { strings, type Row } from "@/lib/growth";
import { dateLabel } from "@/lib/time";
import { Badge } from "./ui";
import { ApiForm, ActionButton } from "./actions";

export const growthLinks = [
  ["/journey", "Your journey"],
  ["/passport", "Experience Passport"],
  ["/grove", "Your Grove"],
  ["/recommendations", "For you"],
  ["/opportunities", "Opportunities"],
  ["/projects", "Projects"],
  ["/showcase", "Showcase"],
  ["/leaderboards", "Leaderboards"],
  ["/calendar", "Calendar"],
];
export function GrowthNav({ active }: { active: string }) {
  const primary = [
    "/journey",
    "/passport",
    "/grove",
    "/opportunities",
    "/calendar",
  ];
  return (
    <nav className="growth-nav" aria-label="Experience navigation">
      {growthLinks
        .filter(([href]) => primary.includes(href))
        .map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={href === active ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      <details className="growth-nav-more">
        <summary aria-label="More experience pages">More</summary>
        <div>
          {growthLinks
            .filter(([href]) => !primary.includes(href))
            .map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={href === active ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
        </div>
      </details>
    </nav>
  );
}
export function Field({
  name,
  label,
  value = "",
  type = "text",
  required = false,
  options,
  area = false,
  max = 2000,
}: {
  name: string;
  label: string;
  value?: any;
  type?: string;
  required?: boolean;
  options?: readonly (readonly [string, string])[];
  area?: boolean;
  max?: number;
}) {
  return (
    <label className="field">
      {label}
      {options ? (
        <select name={name} defaultValue={String(value)} required={required}>
          {options.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea
          name={name}
          defaultValue={String(value)}
          required={required}
          maxLength={max}
          rows={3}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={String(value)}
          required={required}
          maxLength={max}
        />
      )}
    </label>
  );
}
export function CategoryField({ value = "technology" }: { value?: string }) {
  return (
    <Field
      name="category_id"
      label="Experience area"
      value={value}
      options={categories.map((c) => [c[0], c[1]])}
    />
  );
}
export function Check({
  name,
  label,
  checked = false,
}: {
  name: string;
  label: string;
  checked?: boolean;
}) {
  return (
    <label className="check-label">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  );
}
export function GrowthAction({
  action,
  data,
  children,
  disabled,
}: {
  action: string;
  data: Row;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <ActionButton
      action={`growth-${action}`}
      data={data}
      className="btn secondary small"
      disabled={disabled}
    >
      {children}
    </ActionButton>
  );
}
export function GrowthForm({
  action,
  initial = {},
  label = "Save",
  children,
}: {
  action: string;
  initial?: Row;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <ApiForm action={`growth-${action}`} initial={initial} submitLabel={label}>
      {children}
    </ApiForm>
  );
}
export function ExperienceCard({
  entry: x,
  editable = false,
}: {
  entry: Row;
  editable?: boolean;
}) {
  return (
    <article className="panel experience-card" id={`experience-${x.id}`}>
      <div className="row-between">
        <p className="eyebrow">{categoryLabel(x.category_id)}</p>
        <Badge>{String(x.verification).replaceAll("_", " ")}</Badge>
      </div>
      <h2>{x.title}</h2>
      <p className="small muted">
        {dateLabel(x.occurred_at)} · {x.format} · {x.role}
      </p>
      {x.responsibilities && <p>{x.responsibilities}</p>}
      {x.outcome && (
        <p>
          <strong>Outcome: </strong>
          {x.outcome}
        </p>
      )}
      <div className="growth-tags">
        {strings(x.skills).map((s) => (
          <Badge key={s}>{s}</Badge>
        ))}
      </div>
      {x.verifier && <p className="small muted">Confirmed by {x.verifier}</p>}
      {x.achievement === 1 && <p className="eyebrow">Achievement</p>}
      {editable && (
        <details>
          <summary>Reflection and sharing</summary>
          <GrowthForm action="experience-sharing" initial={{ id: x.id }}>
            <Field
              name="reflection"
              label="What did you learn?"
              value={x.reflection}
              area
            />
            <Check
              name="shared"
              label="Include this experience in my shared portfolio"
              checked={x.shared === 1}
            />
          </GrowthForm>
          {x.evidence_url && (
            <a href={x.evidence_url} target="_blank" rel="noreferrer">
              Supporting evidence ↗
            </a>
          )}
        </details>
      )}
    </article>
  );
}
export { OrganicGrove as Grove } from "./organic-grove";
export function ActivityCards({
  rows,
  type,
}: {
  rows: Row[];
  type: "opportunity" | "project";
}) {
  return (
    <div className="growth-grid">
      {rows.map((r) => (
        <article key={r.id} className="panel">
          <div className="row-between">
            <Badge>{categoryLabel(r.category_id)}</Badge>
          </div>
          {r.cover_url && (
            <img
              className="growth-cover"
              src={r.cover_url}
              alt=""
              loading="lazy"
            />
          )}
          <h2>
            <Link
              href={`/${type === "project" ? "projects" : "opportunities"}/${r.id}`}
            >
              {r.title}
            </Link>
          </h2>
          <p>{r.description.slice(0, 220)}</p>
          <p className="small muted">
            {type === "opportunity"
              ? `${r.role} · ${r.minutes} minutes · ${dateLabel(r.deadline)}`
              : `${r.status} · ${r.open_roles || "Team project"}`}
          </p>
          <Link
            className="text-link"
            href={`/${type === "project" ? "projects" : "opportunities"}/${r.id}`}
          >
            View {type} →
          </Link>
        </article>
      ))}
    </div>
  );
}
