# Experience platform extension

Implemented locally in `convene - Copy/EventSphere`, October 23, 2026. No deployment, AWS command, cloud resource change or Git push was performed.

## Open the features

From `EventSphere/app`, with Node 24 LTS:

```powershell
npm ci
npm run setup
npm run demo:growth
npm run dev
```

Open `/events`, create your own account, then choose **My Journey**. Setup preserves existing data and backs up the active SQLite database before pending migrations. Demo seeding is optional, local SQLite only, additive and idempotent. Never seed a production database. There are no demo passwords, and fictional profiles have no authentication identities.

| Route | Behaviour |
| --- | --- |
| `/journey` | Interest, skill, goal, role, availability, location, budget and consent setup; choose, pause, resume or leave four flexible pathways; sample journeys |
| `/passport` | Paginated own experiences, manual external entries, responsibilities, outcomes, reflection, evidence link, skills, verification labels and individual sharing controls; endorsements and reporting |
| `/grove` | Lightweight accessible SVG, confirmed experiences as leaves, verified milestones as flowers and achievements as larger golden fruit; all-time counts, recent-season text and list alternative |
| `/recommendations` | Events, workshops, volunteering and open project roles with explanations and feedback controls |
| `/opportunities` | Search, offer, apply, withdraw, accept and verify completed contributions; capacity checks |
| `/projects` | Independent/event-linked workspaces, team roles, tasks, milestones, updates, supporting links, contribution attribution and lifecycle |
| `/showcase` | Published, moderated projects with team credits, skills, outcomes, compact covers and repository/demo links |
| `/leaderboards` | Campus/overall, month/all-time, separate real/sample views; identity opt-in |
| `/calendar` | Month/list views, filters, saved deadlines, registrations, accepted commitments, milestones, conflicts and private ICS |
| `/portfolio/:id` | Explicitly enabled shared portfolio with selected entries/endorsements; print layout |
| `/demo/:id` | Clearly fictional, simulated portfolio, separate from authenticated identities |

The existing navigation gains one My Journey entry. Feature tabs reuse existing panels, controls, spacing, borders, typography and wine/gold/cream tokens. There are no animation engines, new fonts or external recommendation services. Reduced motion and print styles are included.

## Categories and relationships

Stable IDs and exact labels live in `app/src/lib/categories.ts`:

| ID | Display | Description |
| --- | --- | --- |
| technology | Tech Playground | technology and engineering |
| sports | Sports Arena | sports and fitness |
| creative | Creative Corner | art, design, writing and photography |
| performance | Centre Stage | performing arts |
| leadership | Debate & Dialogue | debate, communication and leadership |
| service | Volunteer Circle | community and social volunteering |
| crew | Behind the Scenes | event volunteering and production |
| learning | Workshop Junction | workshops and learning |
| enterprise | Startup Street | entrepreneurship and business |
| research | Research Radar | research and science |
| community | Campus Connect | networking and peer activities |
| culture | Culture Carnival | cultural and campus celebrations |

Category, format and contribution role are separate fields. Legacy category values remain in original event rows; display/filter mappings recognize Technology/Hackathon, Workshop/Seminar, Sports, Cultural, Music, Art, Entrepreneurship, Social, Debate and Research. Unrecognized legacy categories display as Campus Connect. New event metadata stores the canonical category, format, skills, cost and commitment without rewriting original records.

The additive `20261023000100_experience_platform` migration adds preferences, metadata, experiences, projects/members/items, opportunities/applications, feedback/reports, reactions and journeys, with foreign keys, checks and indexes. PostgreSQL has a matching extension with RLS enabled. Existing database adapters and server authorization remain in use. Historical migration checksums accept LF/CRLF equivalence only; changed SQL is still rejected. Existing migration history is not rewritten.

## Evidence and privacy

Attendance produces a source-keyed experience in the check-in transaction; opening the passport also synchronizes historical attendance without duplicates. Attendance confirms presence, never skill mastery. Completed opportunities and individual project contributions have distinct unique source keys. Students can add external experiences as self-reported. Only an administrator other than the student can verify external evidence. Project owners and opportunity owners verify other people's contributions within their own scope; nobody can award their own verified contribution or points.

Tree growth and scores derive from experience records. Inactivity changes season text, not earned history. The SVG displays a bounded sample per category while its all-time totals include older confirmed experiences. The passport provides paginated access to history. Sharing requires both profile-level opt-in and entry-level opt-in. Public projections omit contact details, credentials, private reflection, evidence URLs and internal source keys. Feedback is published only with its subject's consent and while moderation permits it. Public portfolios show at most 100 selected records; private history is retained.

Project access is owner/member scoped, with contributor/editor/owner roles. Only owners control membership, publication and lifecycle. Public/campus visibility and moderation gate discovery. Opportunity selection/completion is owner scoped and serialized with capacity updates. Reviewer eligibility requires a shared attended event, accepted/completed opportunity or project membership, or the responsible organizer. Self-review and duplicate pair/context submissions are rejected. Reports and moderation are available; administrators review recent external experiences and reported feedback on My Journey, and project moderation on project details.

All mutation routes resolve the authenticated actor from the session and recheck it against the database. Caller-supplied student IDs cannot select another student's recommendations/calendar. Existing same-origin, body-limit, rate-limit and session-version protections apply. HTTP(S)-only supporting links and upload ownership validation apply. Public endpoints do not include private ticket credentials.

## Recommendation rules

`app/src/lib/recommendations.ts` exposes editable weights: chosen interest +30; desired skill +20; matching goal phrase +15; active pathway area +12; confirmed category history +10; preferred role +8; saved/interested +8; same campus +5; unfamiliar category +4. Every card has understandable reasons. Text matching is deterministic and deliberately simple; it does not certify skills or predict career success.

Before scoring, candidates must pass publication/moderation/campus, eligibility, availability-day, schedule-conflict, commitment, cost and location checks. Events/opportunities must also pass capacity, registration-open/deadline and expiry checks. Own, registered, applied and joined activities are removed. Show less, Already experienced, Timing does not work and Explore something different dismiss the selected card; Interested/Save increase relevance. One additional suitable unfamiliar-category suggestion balances exploration. Empty histories receive eligible campus/general suggestions and setup guidance. No sensitive traits are inferred.

Candidate bounds per request: 200 events, 150 opportunities, 100 projects, 100 recent experience areas and 1,000 reactions. Ranking runs on demand; no polling, model, API subscription, vector database or worker. At larger scale, these deliberately bounded windows should be revisited with query plans and traffic measurements. Flexible pathway suggestions use chosen categories and evidence-linked prompts, and can be changed or paused freely.

## Points

`scoring` in `growth.ts` configures attendance 5, verified contribution 15, verified achievement bonus 5, maximum 30/day and 50/category/calendar-month, calculated in Asia/Kolkata. Self-reported and self-verified records score zero. Stable experience source keys prevent duplicate activity rewards. Multiple categories can contribute under the same per-category cap. Verification/revocation is audited; rankings recalculate from current evidence, so revoked verification removes points without a separate points balance drifting out of sync. Ranking windows are bounded to 1,000 opted-in identities / 20,000 experience rows and top 100 results; this is a small-campus implementation, not an unbounded ranking service.

## Samples and catalogue

The optional seed adds **16 fictional students, 48 varied original activities, 160 linked experiences across several months, 8 projects, 8 opportunities and 16 simulated endorsements**, plus milestones and achievements. Interests span technical, sporting, creative, service and mixed journeys. IDs are deterministic; reruns do not duplicate records or connect to real accounts. Seed dates anchor on first insertion, so already-seeded activities do not silently move forward on later runs.

All new listings are fictional and labelled. No real major-event affiliation, unauthorized ticketing or copyrighted poster claims are made. Twelve original small WebP covers are reused across categories. Historical supplied event records remain intact instead of being renamed destructively. Real external event ingestion and licensed posters would require separately verified official sources.

## Verification

Completed local checks: **44/44 integration tests**, **6/6 Chrome browser workflows**, TypeScript and the production build passed. After the final organizer feedback entry point, its focused browser workflow passed again; the 26 core tests also passed with an additional assertion proving concurrent check-in and repeated attendance synchronization create only one passport record. The final clean standalone package passed startup/migration, public asset, database-health and private-calendar authentication smoke checks. `git diff --check` passed. Next.js was patched from 16.4.0 to 16.4.2 after a dependency audit; installation reported zero vulnerabilities.

Desktop/mobile screenshots cover the existing discovery, profile, ticket, organizer and administration flows, all nine new feature pages, and a populated sample portfolio. Keyboard focus on SVG experience links and responsive overflow checks passed. This was manual visual review plus browser assertions, not a complete automated before/after pixel-diff or screen-reader audit; no claim is made that every original page has a paired pre-edit screenshot.

```powershell
npm run typecheck
npm test
npm run build
npx playwright test
npm run package:production
```

Tests use isolated temporary SQLite databases, an embedded PostgreSQL test instance and a separate browser database. They never insert test accounts into the active local database. Coverage includes original registration/authentication/organizer/ticket flows; privacy/verification/revocation; capacity and duplicate prevention; project membership; reviewer eligibility/moderation; recommendation hard filters and explanations; scoring caps; quotas; idempotent samples and foreign-key integrity; and PostgreSQL feature parity. Browser screenshots are saved under ignored `app/test-results/screenshots` for desktop/mobile review. See [runtime requirements](RUNTIME_FOOTPRINT.md) for packaging, measurement and future hosting limits.

Known boundaries: no full project-management suite or real-time chat; no paid calendar/email/AI integrations; no learned predictive model. Calendar display is explicitly Asia/Kolkata and ICS uses UTC. The supplied application is single-campus-timezone oriented; per-user timezone preferences are not introduced. Portfolio collections and ranking/candidate windows are intentionally bounded. A public portfolio's compact tree reflects only explicitly shared records. Production concurrency, sustained memory use and an actual Linux host have not been load-tested.
