import type { Actor } from "@/lib/authorization";
import { recentDiscoveries } from "@/lib/queries";
import { SectionHeading, EventCard } from "./ui";
export async function RecentDiscoveries({ actor }: { actor: Actor }) {
  const events = await recentDiscoveries(actor);
  if (!events.length) return null;
  return (
    <section className="spacer">
      <SectionHeading title="Recently Discovered" />
      <div className="event-grid">
        {events.map((e) => (
          <EventCard
            key={e.id}
            event={{ ...e, confirmed_count: Number(e.confirmed_count) }}
          />
        ))}
      </div>
    </section>
  );
}
