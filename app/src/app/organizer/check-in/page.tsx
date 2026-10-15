import { pageActor } from "@/lib/session";
import { organizationContext, organizationEvents } from "@/lib/queries";
import { PageHeading, EmptyState } from "@/components/ui";
import { OrganizationSwitch } from "@/components/organization-switch";
import { CheckInForm } from "@/components/check-in";
export default async function CheckIn({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
    event?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org, organizations } = await organizationContext(
      actor,
      p.org,
      "attendance",
    ),
    events = await organizationEvents(actor, org.id, "attendance"),
    selected =
      events.find((e) => e.id === p.event) ||
      (p.event ? undefined : events.find((e) => e.status === "published"));
  return (
    <>
      <PageHeading
        title="Ticket Check-in"
        description="One scan. A warm welcome. Verified attendance."
      />
      <OrganizationSwitch
        organizations={organizations}
        current={org}
        path="/organizer/check-in"
      />
      <form className="filter-bar">
        <input name="org" value={org.id} type="hidden" />
        <select
          name="event"
          defaultValue={selected?.id || ""}
          aria-label="Select check-in event"
        >
          {events
            .filter((e) => e.status === "published")
            .map((e) => (
              <option value={e.id} key={e.id}>
                {e.title}
              </option>
            ))}
        </select>
        <button className="btn secondary compact">Select event</button>
      </form>
      {selected ? (
        <section className="panel spacer" style={{ maxWidth: 750 }}>
          <h2 style={{ marginBottom: 23 }}>{selected.title}</h2>
          <CheckInForm eventId={selected.id} />
        </section>
      ) : (
        <EmptyState
          title="No published events"
          description="Check-in is available for your organization’s published events."
          href=""
        />
      )}
    </>
  );
}
