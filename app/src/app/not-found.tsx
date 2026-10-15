import Link from "next/link";
import { Compass } from "lucide-react";
export default function NotFound() {
  return (
    <main
      id="main"
      className="centered panel"
      style={{ padding: 50, textAlign: "center" }}
    >
      <Compass size={55} color="#c9a66b" style={{ margin: "0 auto 25px" }} />
      <p className="eyebrow">A SMALL DETOUR</p>
      <h1>Page Not Found</h1>
      <p className="subtitle" style={{ margin: "20px auto 30px" }}>
        This page may have moved, or the event is no longer publicly available.
      </p>
      <Link className="btn" href="/events">
        Back to exploring
      </Link>
    </main>
  );
}
