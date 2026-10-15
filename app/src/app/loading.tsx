export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading Convene"
      style={{ maxWidth: 1200, margin: "50px auto", padding: 25 }}
    >
      <div
        className="skeleton"
        style={{ height: 50, width: "55%", marginBottom: 30 }}
      />
      <div className="skeleton" style={{ height: 240, marginBottom: 25 }} />
      <div className="three-columns">
        {[1, 2, 3].map((i) => (
          <div className="skeleton" key={i} style={{ height: 280 }} />
        ))}
      </div>
      <span className="sr-only">Loading your campus…</span>
    </div>
  );
}
