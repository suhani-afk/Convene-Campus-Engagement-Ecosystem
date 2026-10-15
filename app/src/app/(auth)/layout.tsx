import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui";
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <img src="/design/discover_events-1.webp" alt="" />
        <Logo />
        <div className="auth-story-content">
          <p className="eyebrow" style={{ color: "#d8ba8a" }}>
            YOUR CAMPUS, CONNECTED
          </p>
          <h2>
            Make room for
            <br />
            the moments
            <br />
            that matter.
          </h2>
          <p>
            Discover new ideas. Find your community. Turn everyday campus life
            into something extraordinary.
          </p>
        </div>
        <p className="auth-story-footer">
          A LITTLE CURIOSITY. A WORLD OF POSSIBILITIES.
        </p>
      </aside>
      <main id="main" className="auth-content">
        <Logo />
        {children}
        <Link href="/events" className="auth-bottom-link inline">
          <ArrowLeft size={14} /> Back to exploring
        </Link>
      </main>
    </div>
  );
}
