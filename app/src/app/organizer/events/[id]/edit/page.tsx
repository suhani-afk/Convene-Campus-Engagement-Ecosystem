import { pageActor } from "@/lib/session";
import { editableEvent, lookupData } from "@/lib/queries";
import { PageHeading, Breadcrumb, Notice } from "@/components/ui";
import { EventForm } from "@/components/event-form";
export const metadata = { title: "Edit Event" };
export default async function EditEvent({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  const actor = await pageActor(),
    { id } = await params,
    event = await editableEvent(actor, id),
    lookup = await lookupData();
  return (
    <>
      <Breadcrumb
        items={[
          {
            label: "Events Manager",
            href: `/organizer/events?org=${event.organization_id}`,
          },
          { label: "Edit Event" },
        ]}
      />
      <PageHeading title="Shape the experience." description={event.title} />
      {event.moderation === "blocked" && (
        <Notice tone="error">
          This event has been blocked by an administrator. Contact your campus
          operator before attempting publication.
        </Notice>
      )}
      <EventForm
        event={event}
        organizationId={event.organization_id}
        categories={lookup.categories}
        venues={lookup.venues.filter((v) => v.college_id === event.college_id)}
      />
    </>
  );
}
