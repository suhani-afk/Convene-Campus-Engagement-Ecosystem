# Convene: Campus Engagement Ecosystem

Convene is a unified campus engagement platform that helps students discover opportunities, participate in activities, document achievements, and build a meaningful record of life beyond academics.

It brings events, volunteering, workshops, projects, skills, feedback, and student journeys into one connected ecosystem.

## Live Application

Explore Convene at **[convene-make-campus-happen.netlify.app](https://convene-make-campus-happen.netlify.app)**.

## Why Convene?

Campus opportunities are often scattered across clubs, departments, social media, and informal groups. Students may miss relevant experiences, while their participation and contributions remain difficult to track.

Convene addresses this through:

- One place to discover campus opportunities
- Verified records of participation and contribution
- A visual journey of student growth
- Personalized and explainable recommendations
- Tools for students, organizers, and administrators

The name **Convene** means *to bring people together*, reflecting the platform’s purpose of connecting students, communities, opportunities, and experiences.

## Core Features

### Event Discovery

Browse and filter campus events across technology, sports, creativity, culture, research, volunteering, entrepreneurship, and other areas.

### Registration and Tickets

Register for events, manage participation, receive digital tickets, and support attendance verification through QR-based workflows.

### Experience Passport

A digital record of a student’s campus journey, including:

- Events and workshops attended
- Volunteer contributions
- Projects and responsibilities
- Skills practised
- Achievements and milestones
- Verified and self-reported experiences

The passport uses category stamps and detailed entries to create a portfolio-style experience record.

### Your Grove

A visual representation of student growth:

- **Roots** represent interests and goals
- **Branches** represent experience categories
- **Leaves** represent participation
- **Flowers** represent learning milestones
- **Fruits** represent achievements and contributions

Every visual element connects to the experience that produced it.

### Journey Roadmap

A flexible, progression-based roadmap that suggests possible next steps, such as:

> Workshop → Practice → Project → Showcase

Students can explore pathways, complete milestones, change direction, or pursue multiple interests.

### Personalized Recommendations

Convene recommends suitable events, workshops, projects, and volunteering opportunities using selected interests, skills, previous participation, preferred roles, availability, goals, and feedback.

Each recommendation includes a clear reason instead of functioning as a black box.

### Opportunity Board

Discover and apply for community volunteering, event volunteering, technical and creative roles, project contributions, competition teams, and short-term campus responsibilities.

### Projects and Showcase

Students can continue working together after an event, document individual contributions, manage milestones, and publish selected work to a campus-wide project showcase.

### Calendar

A private calendar combines registered events, saved opportunities, application deadlines, volunteer commitments, and project milestones. Month and list views help students plan their participation and identify scheduling conflicts.

### Leaderboards

Campus and overall leaderboards recognize verified participation, meaningful contributions, and achievements through transparent scoring.

### Structured Feedback

Eligible peers and organizers can provide feedback connected to a shared event, opportunity, or project. Students control which endorsements appear in their public portfolio.

## Experience Categories

| Category | Focus |
|---|---|
| Tech Playground | Technology and engineering |
| Sports Arena | Sports and fitness |
| Creative Corner | Art, design, writing and photography |
| Centre Stage | Performing arts |
| Debate & Dialogue | Debate, communication and leadership |
| Volunteer Circle | Community and social volunteering |
| Behind the Scenes | Event volunteering and production |
| Workshop Junction | Workshops and learning |
| Startup Street | Entrepreneurship and business |
| Research Radar | Research and science |
| Campus Connect | Networking and peer activities |
| Culture Carnival | Cultural and campus celebrations |

## User Workspaces

### Student Workspace

Students can discover opportunities, register for events, manage tickets, build their Passport, view their Grove, follow journey pathways, and create a shareable portfolio.

### Organizer Workspace

Organizers can create events, manage registrations, verify attendance, coordinate teams, publish opportunities, and review participation.

### Administrator Workspace

Administrators can manage campuses, users, moderation, categories, permissions, platform activity, and verified records.

## Technology Stack

- **Frontend:** Next.js, React, TypeScript, and Tailwind CSS
- **Backend:** Next.js server routes and server actions
- **Authentication:** Auth.js
- **Database:** Prisma with SQLite and PostgreSQL support
- **Validation:** Zod
- **Testing:** Vitest and Playwright
- **Media processing:** Sharp
- **Password hashing:** Argon2

## Local Development

### Requirements

- Node.js 24 LTS
- npm

### Setup

```bash
git clone https://github.com/suhani-afk/Convene-Campus-Engagement-Ecosystem.git
cd convene
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Copy the example environment configuration before starting:

```bash
cp app/.env.example app/.env
```

Update the local environment values as required.

## Testing

Run the automated test suite:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

Run browser-based tests:

```bash
npm run test:e2e
```

## Application Access

The application includes Student, Organizer, and Administrator workspaces. Evaluation credentials are provided separately to authorized reviewers. New students may also create an account through the sign-up page.

## License

See the [LICENSE](LICENSE) file for licensing information.


