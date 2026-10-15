import Link from "next/link";
import {
  Search,
  Bell,
  UserRound,
  Plus,
  ArrowUpRight,
  GraduationCap,
} from "lucide-react";
import { currentActor, pageActor } from "@/lib/session";
import { userOrganizations } from "@/lib/queries";
import { read } from "@/lib/sqlite";
import { Logo } from "./ui";
import {
  CampusNavigation,
  LogoutButton,
  WorkspaceNavigation,
} from "./navigation";
export async function CampusShell({ children }: { children: React.ReactNode }) {
  const actor = await currentActor();
  const unread = actor
    ? await read(async (db) =>
        Number(
          (await db
            .prepare(
              "SELECT COUNT(*) n FROM notifications WHERE user_id=? AND is_read=0",
            )
            .get(actor.profileId))!.n,
        ),
      )
    : 0;
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <form className="global-search" action="/events">
            <Search size={20} />
            <input
              name="q"
              aria-label="Search campus events"
              placeholder="Search campus events…"
            />
          </form>
          <CampusNavigation />
          <div className="header-actions">
            {actor ? (
              <>
                <Link
                  href="/notifications"
                  className="icon-link"
                  aria-label={`Notifications, ${unread} unread`}
                >
                  <Bell size={21} />
                  {unread > 0 && <span className="notification-dot" />}
                </Link>
                <details className="profile-menu">
                  <summary aria-label="Account menu">
                    <span className="avatar small-avatar">
                      {actor.name.slice(0, 1)}
                    </span>
                  </summary>
                  <div className="dropdown">
                    <p className="small muted">Signed in as</p>
                    <strong>{actor.name}</strong>
                    <Link href="/profile">My profile</Link>
                    <Link href="/settings">Settings</Link>
                    <Link href="/organizer">Organizer workspace</Link>
                    {actor.roles.includes("admin") && (
                      <Link href="/admin">System administration</Link>
                    )}
                    <LogoutButton />
                  </div>
                </details>
              </>
            ) : (
              <Link className="btn compact" href="/login">
                Sign in <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="campus-main">
        {children}
      </main>
      <Footer />
    </>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <Logo />
      <nav aria-label="Footer">
        <Link href="/about/privacy">Privacy policy</Link>
        <Link href="/about/terms">Terms of service</Link>
        <Link href="/about/help">Help center</Link>
      </nav>
      <span>© {new Date().getFullYear()} Convene Campus.</span>
    </footer>
  );
}
export async function WorkspaceShell({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const actor = await pageActor();
  const organizations = await userOrganizations(actor);
  return (
    <div className="workspace">
      <aside className="sidebar">
        <div className="workspace-brand">
          <div className="workspace-mark">
            <GraduationCap size={25} />
          </div>
          <div>
            <Link
              href={admin ? "/admin" : "/organizer"}
              className="workspace-title"
            >
              {admin ? "Convene Admin" : "Organizer Workspace"}
            </Link>
            <p>Campus Management</p>
          </div>
        </div>
        {!admin &&
          organizations.some((o) => o.permissions.includes("events")) && (
            <Link className="btn sidebar-create" href="/organizer/events/new">
              <Plus size={20} /> Create Event
            </Link>
          )}
        <WorkspaceNavigation admin={admin} memberships={organizations} />
        <div className="sidebar-user">
          <span className="avatar">{actor.name.slice(0, 1)}</span>
          <div>
            <strong>{actor.name}</strong>
            <p>{admin ? "Administrator" : "Campus community"}</p>
          </div>
        </div>
      </aside>
      <main id="main" className="workspace-main">
        {children}
      </main>
    </div>
  );
}
