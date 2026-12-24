import { publicPortfolio } from "@/lib/growth";
import { notFound } from "next/navigation";
import { PageHeading } from "./ui";
import { ExperienceCard, Grove } from "./growth-ui";
import { PrintTicket as PrintButton } from "./actions";
export async function PortfolioView({
  id,
  demo = false,
}: {
  id: string;
  demo?: boolean;
}) {
  let data;
  try {
    data = await publicPortfolio(id, demo);
  } catch {
    notFound();
  }
  return (
    <main className="portfolio-page">
      <PageHeading
        eyebrow="EXPERIENCE PASSPORT"
        title={data.user.display_name}
        description={data.user.college}
      >
        <PrintButton label="Print portfolio" />
      </PageHeading>
      <Grove experiences={data.experiences} publicView />
      <div className="growth-stack" id="experience-timeline">
        {data.experiences.map((x) => (
          <ExperienceCard key={x.id} entry={x} />
        ))}
      </div>
      {data.feedback.length > 0 && (
        <section className="panel">
          <h2>Selected endorsements</h2>
          {data.feedback.map((f, i) => (
            <article key={i}>
              <h3>{f.author}</h3>
              <p>{f.contribution}</p>
              <p>{f.strengths}</p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
