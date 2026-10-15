import Link from "next/link";
import { Bell, Settings, CheckCheck } from "lucide-react";
import { pageActor } from "@/lib/session";
import { notificationsData } from "@/lib/queries";
import { dateLabel, timeLabel } from "@/lib/time";
import { PageHeading, EmptyState } from "@/components/ui";
import { ActionButton } from "@/components/actions";
export const metadata = { title: "Notifications" };
export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
  }>;
}) {
  const p = await searchParams,
    page = Math.max(1, Math.floor(Number(p.page) || 1)),
    actor = await pageActor(),
    rows = await notificationsData(actor, (page - 1) * 30);
  return (
    <>
      <PageHeading
        title="Notification Center"
        description="The latest from your campus community, in one place."
      >
        <Link className="btn secondary" href="/settings">
          <Settings size={16} /> Settings
        </Link>
        <ActionButton
          action="read-notifications"
          data={{}}
          className="btn secondary"
        >
          <CheckCheck size={16} /> Mark all read
        </ActionButton>
      </PageHeading>
      <section className="panel">
        {rows.length ? (
          rows.map((n) => (
            <article
              className={`notification-item ${n.is_read ? "" : "unread"}`}
              key={n.id}
            >
              <div className="notification-icon">
                <Bell size={21} />
              </div>
              <div>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
                <time>
                  {dateLabel(n.created_at)} · {timeLabel(n.created_at)}
                </time>
              </div>
              {!n.is_read && (
                <ActionButton
                  className="text-button small"
                  action="read-notifications"
                  data={{ notificationId: n.id }}
                >
                  Mark read
                </ActionButton>
              )}
            </article>
          ))
        ) : (
          <EmptyState
            title="You’re all caught up"
            description="Registration confirmations and updates from your events will appear here."
          />
        )}
      </section>
      {(page > 1 || rows.length === 30) && (
        <div className="pagination">
          {page > 1 && (
            <Link
              className="btn secondary"
              href={`/notifications?page=${page - 1}`}
            >
              Previous
            </Link>
          )}
          {rows.length === 30 && (
            <Link
              className="btn secondary"
              href={`/notifications?page=${page + 1}`}
            >
              More notifications
            </Link>
          )}
        </div>
      )}
    </>
  );
}
