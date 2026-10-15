import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { discoverEvents, lookupData } from "@/lib/queries";
import { currentActor } from "@/lib/session";
import {
  EventCard,
  PageHeading,
  SectionHeading,
  EmptyState,
} from "@/components/ui";
export const metadata = { title: "Discover Events" };
export default async function Events({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const filters = await searchParams;
  const actor = await currentActor();
  const [{ events, total, page, pages }, lookups] = await Promise.all([
    discoverEvents(filters, actor),
    lookupData(),
  ]);
  const url = (changes: Record<string, string>) =>
    `/events?${new URLSearchParams({ ...filters, ...changes, page: changes.page || "1" })}`;
  return (
    <>
      <PageHeading
        title="Discover Events"
        description="Find academic, social, and cultural events across campus."
      >
        <span className="campus-note">
          <span className="status-dot" />
          {total} experiences to explore
        </span>
      </PageHeading>
      <div className="chip-row" aria-label="Event categories">
        <Link
          className={`chip ${!filters.category ? "selected" : ""}`}
          href={url({ category: "" })}
        >
          All events
        </Link>
        {lookups.categories.map((category) => (
          <Link
            className={`chip ${filters.category === category ? "selected" : ""}`}
            key={category}
            href={url({ category })}
          >
            {category}
          </Link>
        ))}
      </div>
      {!filters.q &&
        !filters.category &&
        !filters.college &&
        !filters.organization &&
        !filters.date &&
        page === 1 && (
          <section className="category-section">
            <SectionHeading title="Browse by Category" />
            <div className="category-tiles">
              <Link
                className="category-tile"
                href={url({
                  category:
                    lookups.categories.find((c) =>
                      /seminar|academic/i.test(c),
                    ) || "Workshop",
                })}
              >
                <img
                  src="/design/discover_events-0.webp"
                  alt="Campus lecture hall"
                />
                <div>
                  <span className="badge wine">Academic</span>
                  <h3>Lectures &amp; Seminars</h3>
                  <p>
                    A fresh perspective starts here <ArrowUpRight size={17} />
                  </p>
                </div>
              </Link>
              <Link
                className="category-tile"
                href={url({
                  category:
                    lookups.categories.find((c) => /cultur/i.test(c)) ||
                    lookups.categories[0],
                })}
              >
                <img
                  src="/design/discover_events-1.webp"
                  alt="Students gathering at a campus fair"
                />
                <div>
                  <span className="badge gold">Community</span>
                  <h3>Campus Life</h3>
                  <p>
                    Find your people <ArrowUpRight size={17} />
                  </p>
                </div>
              </Link>
            </div>
          </section>
        )}
      <section>
        <SectionHeading
          title={
            filters.q
              ? `Results for “${filters.q.slice(0, 80)}”`
              : "Upcoming Events"
          }
        />
        <form action="/events" className="filter-bar">
          <label className="search-field">
            <Search size={18} />
            <input
              type="search"
              name="q"
              placeholder="Search by event name"
              defaultValue={filters.q}
              aria-label="Search by event name"
            />
          </label>
          {filters.category && (
            <input type="hidden" name="category" value={filters.category} />
          )}
          <select
            name="college"
            defaultValue={filters.college || ""}
            aria-label="Filter by college"
          >
            <option value="">All colleges</option>
            {lookups.colleges.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            name="organization"
            defaultValue={filters.organization || ""}
            aria-label="Filter by organization"
          >
            <option value="">All organizations</option>
            {lookups.organizations.map((o) => (
              <option value={o.id} key={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <input
            name="date"
            type="date"
            defaultValue={filters.date}
            aria-label="Events from date"
          />
          <select
            name="sort"
            defaultValue={filters.sort || "soonest"}
            aria-label="Sort events"
          >
            <option value="soonest">Soonest first</option>
            <option value="popular">Most popular</option>
            <option value="newest">Newest</option>
          </select>
          <button className="btn compact secondary">
            <SlidersHorizontal size={16} /> Apply
          </button>
        </form>
        <div className="results-meta">
          <span>
            {total} {total === 1 ? "event" : "events"} found
          </span>
          {Object.values(filters).some(Boolean) && (
            <Link href="/events" className="text-link">
              Clear filters
            </Link>
          )}
        </div>
        {events.length ? (
          <div className="event-grid">
            {events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No events found"
            description="Try a different search, college or category."
            href="/events"
            action="Reset filters"
          />
        )}
        {pages > 1 && (
          <nav className="pagination" aria-label="Pagination">
            {page > 1 && (
              <Link
                className="btn secondary"
                href={url({ page: String(page - 1) })}
              >
                Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link
                className="btn secondary"
                href={url({ page: String(page + 1) })}
              >
                Next <ArrowRight size={16} />
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
