"use client";
import Link from "next/link";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main id="main" className="centered panel" style={{ padding: 40 }}>
      <p className="eyebrow">LET’S TRY THAT AGAIN</p>
      <h1>We hit a little detour.</h1>
      <p className="subtitle" style={{ margin: "20px 0" }}>
        This view is unavailable, or your account does not have permission to
        access it.
      </p>
      <div className="inline">
        <button className="btn" onClick={reset}>
          Try again
        </button>
        <Link className="btn secondary" href="/events">
          Explore events
        </Link>
      </div>
    </main>
  );
}
