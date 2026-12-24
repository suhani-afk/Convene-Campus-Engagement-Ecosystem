"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LogOut,
  LayoutDashboard,
  CalendarDays,
  BarChart3,
  Users,
  Ticket,
  ScanLine,
  ShieldCheck,
  Settings,
  Compass,
  Bell,
  UserRound,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
export function CampusNavigation() {
  const path = usePathname();
  return (
    <nav className="campus-nav" aria-label="Main navigation">
      {[
        ["/dashboard", "Dashboard"],
        ["/events", "Explore"],
        ["/my-events", "My Events"],
        ["/journey", "My Journey"],
      ].map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path.startsWith(href) ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
export function LogoutButton() {
  return (
    <button
      className="text-button"
      onClick={() => signOut({ callbackUrl: "/events" })}
    >
      <LogOut size={16} /> Sign out
    </button>
  );
}
const links = [
  ["", "Overview", LayoutDashboard],
  ["/events", "Events Manager", CalendarDays],
  ["/registrations", "Registrations", Ticket],
  ["/check-in", "Check-in", ScanLine],
  ["/analytics", "Analytics", BarChart3],
  ["/team", "Team", Users],
] as const;
export function WorkspaceNavigation({
  orgId,
  permissions,
  admin = false,
  memberships = [],
}: {
  orgId?: string;
  permissions?: string[];
  admin?: boolean;
  memberships?: {
    id: string;
    permissions: string[];
    is_approved: number;
  }[];
}) {
  const path = usePathname(),
    search = useSearchParams(),
    [open, setOpen] = useState(false);
  orgId =
    search.get("org") ||
    orgId ||
    memberships.find((m) => m.is_approved === 1)?.id;
  permissions =
    memberships.find((m) => m.id === orgId)?.permissions || permissions || [];
  const permitted = (suffix: string) =>
    !permissions ||
    permissions.includes(
      suffix === "/events"
        ? "events"
        : suffix === "/registrations"
          ? "registrations"
          : suffix === "/check-in"
            ? "attendance"
            : suffix === "/team"
              ? "team"
              : suffix === "/analytics"
                ? "analytics"
                : "analytics",
    );
  return (
    <>
      <button
        className="mobile-menu btn secondary"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {open ? <X size={18} /> : <Menu size={18} />} Workspace menu
      </button>
      <nav
        className={`workspace-nav ${open ? "open" : ""}`}
        aria-label="Workspace navigation"
      >
        {admin ? (
          <>
            <Link href="/admin" aria-current="page">
              <ShieldCheck size={21} /> System Administration
            </Link>
            <a href="#accounts">
              <Users size={21} /> Users
            </a>
            <a href="#organizations">
              <LayoutDashboard size={21} /> Organizations
            </a>
            <a href="#moderation">
              <CalendarDays size={21} /> Moderation
            </a>
            <a href="#audit">
              <BarChart3 size={21} /> Audit log
            </a>
          </>
        ) : (
          links
            .filter(([s]) => permitted(s))
            .map(([suffix, label, Icon]) => (
              <Link
                onClick={() => setOpen(false)}
                key={suffix}
                href={`/organizer${suffix}${orgId ? `?org=${orgId}` : ""}`}
                aria-current={
                  (
                    suffix
                      ? path.startsWith(`/organizer${suffix}`)
                      : path === "/organizer"
                  )
                    ? "page"
                    : undefined
                }
              >
                <Icon size={21} />
                {label}
              </Link>
            ))
        )}
        <div className="nav-bottom">
          <Link href="/events">
            <Compass size={21} /> Student view
          </Link>
          <Link href="/settings">
            <Settings size={21} /> Settings
          </Link>
          <Link href="/about/help">
            <Bell size={21} /> Help center
          </Link>
        </div>
      </nav>
    </>
  );
}
