import { PageHeading, EmptyState, Notice } from "@/components/ui";
export default function States() {
  return (
    <>
      <PageHeading
        title="Platform States"
        description="The same thoughtful experience, even between moments."
      />
      <div className="two-columns">
        <EmptyState
          title="No Events Found"
          description="A fresh perspective might be one filter away."
          action="Explore events"
        />
        <section className="panel">
          <h2>Looking for something?</h2>
          <p className="subtitle" style={{ marginTop: 15 }}>
            Unavailable pages have a clear route back to campus.
          </p>
          <a
            className="btn secondary spacer"
            href="/a-page-that-does-not-exist"
          >
            Preview 404 state
          </a>
        </section>
      </div>
      <div className="spacer">
        <Notice tone="success">
          Confirmation messages appear after a successful database operation.
        </Notice>
        <Notice tone="error">
          Validation errors explain what needs to change before a form can be
          saved.
        </Notice>
      </div>
    </>
  );
}
