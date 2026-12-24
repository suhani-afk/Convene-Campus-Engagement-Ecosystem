# Local demonstration and visual refresh

The Passport now opens as a book: its first page contains identity, summary and category stamps. Selecting a stamp turns to that category, and selecting an entry reveals its event or contribution details. The Journey and Grove use an optimized local botanical illustration with fixed category marker positions; verified contributions and achievements add the exact flower and fruit specified in `app/src/lib/botanical-categories.ts`. The isolated student demo includes simulated verified experiences in all 12 categories. Browser screenshots and checks are under ignored `app/test-results/passport-tree`; run `node scripts/verify-passport-tree.mjs` with the demo server running.

Latest Journey UI: the supplied four-panel reference replaces the earlier full-width roadmap layout. It contains an interactive tree/timeline and evidence card, filterable recent experiences, compact selectable pathways, and Interests/Availability/Sharing tabs. Sample Journeys was removed from My Journey without deleting sample data or portfolio routes. The latest category display name is **Event Crew**, retaining internal ID `crew` and an alias for the former Behind the Scenes label. Category flowers, fruit and accent colours are defined in `app/src/lib/botanical-categories.ts`; botanical symbols use lightweight original SVG shapes. Reference checks and screenshots are in `app/test-results/journey-reference`; regenerate with `node scripts/verify-journey-design.mjs` while the demo server runs.

The local walkthrough remains in `convene - Copy/EventSphere` and runs separately on port 3001. A consistent snapshot of its database and posters now also serves the existing AWS HTTPS site on the same port as the earlier deployment. The earlier AWS database and uploads are preserved for rollback; see [AWS deployment](AWS_DEPLOYMENT.md).

## Start and sign in

From `EventSphere/app`:

```powershell
npm run demo:local:setup
npm run demo:local
```

Open **http://127.0.0.1:3001/login**. Use the randomly generated credentials in **`app/data/local-demo/credentials.json`**. The keys `student`, `organizer` and `administrator` identify the three presentation accounts. `peer`, `mentor` and `teammate` support realistic shared contexts. No passwords are embedded in source, printed in logs or committed. All accounts and privileged roles exist only in the isolated demonstration database. Fictional sample portfolio profiles remain unable to sign in; they are not converted into authenticated users.

The ordinary application continues to use http://127.0.0.1:3000. Demo sessions use separate cookie names because different localhost ports alone do not isolate cookies. Use separate browser profiles to keep multiple demo roles signed in simultaneously, or sign out before switching roles.

The walkthrough no longer displays a site-wide demo banner or demo badges on ordinary cards. `npm run demo:copy` cleans presentation text only in the marked isolated database and saves a backup at `app/data/local-demo/backups/before-copy-polish.db`. Internal `is_demo` flags, permissions and real/sample leaderboard separation remain intact. Public sample portfolios and the direct sample-ranking view still disclose that their verification is simulated.

## Presentation route

1. Sign in as **student**. On the dashboard, show the upcoming registered event, ticket and notifications. Open **My Journey** to see chosen interests and goals, an active pathway and a flourishing tree. Select a flower or fruit: it reveals date, role and verification and links to supporting evidence. Keyboard users can tab to tree elements and press Enter.
2. Open a roadmap node. Completed steps link to confirmed, relevant experience; suggested steps show eligible alternatives, explanations and calendar access. Choose, pause, resume or leave a direction. No other application features become locked.
3. Open **Experience Passport**. Show attendance, verified contributions, self-reported reflection, sharing controls and selected peer feedback. The demo includes technical and non-technical learning across several months. Enable only selected records in a public portfolio; private reflections and ticket credentials remain private.
4. Open **For you**, **Opportunities** and **Calendar**. Show recommendations, saved opportunities, a pending application, an accepted upcoming volunteer commitment and a completed verified contribution. Calendar has registered events, commitment dates, saved deadlines and project milestones. Export ICS to demonstrate the private calendar.
5. Open **Projects** and **Showcase**. “Campus Without Barriers” is ongoing, with team members, a task, update and milestone. “Stories of Accessible Campus” is completed with an individually attributed, verified contribution. Show opt-in leaderboard views; all identities in this isolated environment are fictional, including those under the normal member filter. The separate sample ranking dataset remains available by direct `?demo=1` URL, with an explicit disclosure.
6. Switch to **organizer**. Open the approved Convene Campus Collective. Show published events, a draft, a completed workshop and a cancelled activity; participants, attendance, exports, analytics and team controls. Open opportunity applications to demonstrate selection and completion permissions. Organizer feedback is available for checked-in attendees.
7. Switch to **administrator**. Review pending organization approval, the remaining self-reported experience, the simulated feedback report and audit entries. Project moderation controls are on project detail pages. Do not use administration to verify the administrator's own experiences.

## Isolation and repeatability

The fixed demo path is `app/data/local-demo/convene.db`; uploads are its sibling `uploads` directory. The source is the preserved reference fixture, never the active database. The setup refuses production, hosted PostgreSQL, unmarked existing databases, unexpected markers, directory symlinks/junctions and hard-linked database files. Credentials, a persistent local secret, environment marker and walkthrough manifests remain under the ignored demo directory. The server binds loopback only, disables SMTP/Google/cloud upload configuration and uses `.next-local-demo` for its cache.

Setup uses normal password hashing, session validation, scoped mutations, application capacity checks, distinct verifiers and duplicate-safe experience sources. It does not add an authentication bypass. Simulated historical dates are adjusted only inside the marked demo fixture before completion is verified through normal business operations. Completed setup reruns retain account credentials, identities and linked records. Interrupted partial initial fixture creation may require operator review of the isolated fixture; setup never resets a database automatically.

## Tree and roadmap

The locally stored 220 KB botanical WebP gives the tree its natural silhouette. Seed, sprout, young plant, developing tree and flourishing tree stages derive from confirmed experience counts. Fixed branch positions hold category markers; exact category flowers and fruit are lightweight SVG overlays derived from verified contributions and achievements. Decorative leaves do not award progress. Inactivity never removes earned progress. The Passport provides a readable list and print alternative. No runtime image-generation API or animation engine is used.

The winding roadmap uses original Convene styling and Lucide icons. Relevant confirmed evidence is matched against step-specific activity/role patterns; arbitrary overall counts never complete a step. It is a flexible visual guide rather than a certificate, prerequisite lock or career prediction. Suggestions are bounded, authenticated recommendations in the chosen area. A student should choose the activity that fits the step; absence of suitable opportunities is explicitly explained. The current matcher is deterministic and can be refined with more structured activity metadata.

## Event artwork and catalogue

`scripts/catalogue-art.ts` authors an original editorial poster for each of the 114 isolated demo events. The posters combine event-specific titles and dates, subject-matched vector motifs and varied layouts within the existing Convene palette. They are local WebP files, bounded to 120 KiB each; the current set totals about 2.3 MB. Run `npm run demo:posters` from `app` to refresh them without changing event records or touching uploaded images. `public/growth-covers/catalogue-sources.json` records each event title, local asset, bytes and original-art rights. No third-party posters, hotlinks, stock subscriptions or external event affiliations are introduced.

`scripts/refresh-demo-catalogue.ts` updates only the marked demo database: titles, descriptions and covers retain event IDs and linked registrations/evidence. Legacy numbered demo titles become category-appropriate named concepts, and poster titles match the corresponding event. Genuine user-created events in the normal database are untouched. Original category assets remain preserved because the normal database still references them.

## Validation and scope limits

Current checks: 47 integration tests passed, including hosted/production/path isolation and roadmap evidence filtering; TypeScript and production build passed. Chrome walkthroughs passed for student (10 pages), organizer (5 pages) and administrator (2 pages), each at desktop and 390 px mobile widths. Tree keyboard activation, evidence details, roadmap expansion and student verification denial passed. The standalone runtime smoke test passed. Demo SQLite integrity is `ok`, foreign-key checks are clean and catalogue title duplicates are zero. Repeated completed setup preserves credentials and records.

Run `npm test`, `npm run typecheck`, `npm run build`, and with the demo server running `node scripts/verify-local-demo.mjs`. The browser script reads ignored credentials locally, signs in through the ordinary form, checks desktop/mobile pages for all three roles, exercises tree keyboard activation and roadmap expansion, and checks student verification is denied. Screenshots and results are under ignored `app/test-results/demo-refresh`. Existing screenshots were preserved under `app/test-results/before-refresh` before editing.

The demo is for loopback-only presentation, not deployment. Dates remain stable on completed reruns rather than silently shifting historical evidence forward; recreate a separately reviewed fixture if a future presentation needs a new date window. No guaranteed free hosting or production load capacity is claimed. Future deployment still needs a target-platform build, persistent storage, backups and an explicit cost review.
