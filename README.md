<div align="center">

<img src="docs/convene-wordmark.svg" alt="Convene." width="250" />

### Make campus happen. Keep the journey.

Convene brings campus opportunities into one place, then turns every workshop, project,
competition and contribution into a verified story of skills and growth.

<p>
  <a href="https://convene-make-campus-happen.netlify.app"><img alt="Open Convene" src="https://img.shields.io/badge/Open%20Convene-Live-7E2948?style=for-the-badge" /></a>
  <a href="#run-locally"><img alt="Run locally" src="https://img.shields.io/badge/Run-Locally-FAF6EE?style=for-the-badge&labelColor=D5A84B&color=FAF6EE" /></a>
</p>

</div>

## Campus life deserves a record

Students discover valuable experiences across clubs, departments and communities, but the story often disappears after the event ends. Convene connects the full journey: find an opportunity, take part, contribute, preserve evidence and discover a meaningful next step.

<img src="docs/screenshots/explore.png" alt="Explore campus events in Convene" width="100%" />

| Discover | Record | Grow |
| --- | --- | --- |
| Browse events, workshops, volunteer roles and projects across campus. | Build an Experience Passport from confirmed participation, verified contributions and self-reported work. | Watch Your Grove reflect explored areas, achievements and the skills practised along the way. |

## What makes Convene different

### Experience Passport

A shareable record of life beyond academics. Category stamps open into detailed experience pages with roles, contributions, skills, outcomes and verification status.

<img src="docs/screenshots/passport.png" alt="Convene Experience Passport with identity record and category stamps" width="100%" />

### Your Grove

Campus growth becomes visual without reducing it to a score. Leaves represent attendance, flowers represent contributions and fruit marks achievements. Each botanical branch maps to a campus experience category.

<p align="center">
  <img src="docs/screenshots/grove.png" alt="Convene Grove visualizing experience categories as a flourishing tree" width="76%" />
</p>

### A journey with a next step

Explainable recommendations use interests, goals, availability and past participation to suggest events, roles and projects. Flexible pathways connect learning to practice, contribution and showcase opportunities.

<img src="docs/screenshots/journey.png" alt="Convene student journey with a growing experience tree and verified experience records" width="100%" />

```mermaid
flowchart LR
    A[Discover] --> B[Join]
    B --> C[Contribute]
    C --> D[Verify]
    D --> E[Experience Passport]
    E --> F[Your Grove]
    F --> G[Explore the next step]

    style A fill:#FAF6EE,stroke:#D5A84B,color:#3B252B
    style B fill:#FAF6EE,stroke:#D5A84B,color:#3B252B
    style C fill:#EBD7DD,stroke:#7E2948,color:#3B252B
    style D fill:#EBD7DD,stroke:#7E2948,color:#3B252B
    style E fill:#7E2948,stroke:#7E2948,color:#FFFFFF
    style F fill:#A9C4A0,stroke:#6F8C68,color:#243222
    style G fill:#FAF6EE,stroke:#D5A84B,color:#3B252B
```

## Inside Convene

### Student dashboard

Personal recommendations, recent registrations, schedule and participation impact in one clear view.

<img src="docs/screenshots/student-dashboard.png" alt="Personalized Convene student dashboard" width="100%" />

### Organizer workspace

Create events, manage participants and understand registration, attendance and category trends.

<img src="docs/screenshots/organizer-analytics.png" alt="Convene organizer analytics workspace" width="100%" />

### Administrator workspace

Manage accounts and organizations, moderate the platform and review important activity.

<img src="docs/screenshots/administrator-workspace.png" alt="Convene administrator platform overview" width="100%" />

## One ecosystem, three views

| Student | Organizer | Administrator |
| --- | --- | --- |
| Discover opportunities, register, manage tickets, build a Passport, grow a Grove and follow personal pathways. | Publish events, manage registrations and check-in, coordinate teams and review participation analytics. | Manage users and organizations, moderate platform activity and audit important changes. |

Convene also includes opportunity applications, continuing projects, a campus project showcase, structured feedback, calendars, leaderboards and print-friendly portfolio views.

## Technology

<p>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-7E2948?logo=next.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-EBD7DD?logo=react&logoColor=7E2948" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-D5A84B?logo=typescript&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-7-7E2948?logo=prisma&logoColor=white" />
  <img alt="PostgreSQL and SQLite" src="https://img.shields.io/badge/Data-PostgreSQL%20%7C%20SQLite-A9C4A0" />
</p>

- **Interface:** Next.js, React, TypeScript and Tailwind CSS
- **Application:** Next.js server routes, Auth.js, Zod and Prisma
- **Data:** PostgreSQL in the hosted application with SQLite support for local development
- **Visuals:** Recharts, lightweight SVG/CSS graphics and optimized image assets
- **Quality:** Node test runner, Playwright, TypeScript and production build checks

## Run locally

**Requirements:** Node.js 24 and npm.

```bash
git clone https://github.com/suhani-afk/Convene-Campus-Engagement-Ecosystem.git
cd Convene-Campus-Engagement-Ecosystem
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verify the application

```bash
npm test
npm run typecheck
npm run build
```

The test suite covers authentication and roles, registrations and tickets, capacity handling, Passport verification, Grove progression, recommendations, project permissions, feedback, calendars, leaderboards and migrations.

## Project structure

```text
app/
  src/               Pages, components and feature logic
  prisma/            Schema and SQLite migrations
  netlify/database/  PostgreSQL migrations
  public/            Interface visuals and event artwork
  scripts/           Setup, migration and data utilities
  tests/             Application tests
docs/                Architecture, screenshots and design references
references/          Preserved source material
```

## License

See [LICENSE](LICENSE) for licensing information.

<div align="center">

**Find your people. Build your journey. Show what you did.**

</div>
