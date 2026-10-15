import { pageActor } from "@/lib/session";
import { organizationContext, lookupData } from "@/lib/queries";
import { PageHeading, Breadcrumb } from "@/components/ui";
import { EventForm } from "@/components/event-form";
export const metadata = { title: "Create New Event" };
export default async function NewEvent({
  searchParams,
}: {
  searchParams: Promise<{
    org?: string;
  }>;
}) {
  const p = await searchParams,
    actor = await pageActor(),
    { org } = await organizationContext(actor, p.org, "events"),
    lookup = await lookupData();
  return (
    <>
      <Breadcrumb
        items={[
          { label: "Events Manager", href: `/organizer/events?org=${org.id}` },
          { label: "Create New Event" },
        ]}
      />
      <PageHeading
        title="Create New Event"
        description={`An idea worth sharing. An experience worth creating. · ${org.name}`}
      />
      <EventForm
        organizationId={org.id}
        categories={lookup.categories}
        venues={lookup.venues.filter((v) => v.college_id === org.college_id)}
      />
    </>
  );
}
