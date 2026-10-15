# Convene technical assessment

## Existing materials (14 October 2026)

The React/Vite scaffold imports missing pages. Express login and registration return placeholder messages and use an unconnected MongoDB model. No working authentication, persisted events, or existing SQLite integration needs migration. Preserve `frontend/`, `backend/`, original design screenshots, and Docker demo for reference; implement the requested stack in `app/`. The root commands will target this application. Original ZIPs in Downloads remain unchanged; extracted originals are in `references/`.

SQLite 3.51.2: `integrity_check=ok`, zero foreign-key violations. 14 existing tables: colleges (8), users (250 fictional profiles), user_roles (287), organizations (20), organization_members (80), venues (16), events (60), registrations (1250), tickets (1250), attendance (500), notifications (300), notification_preferences (250), audit_logs (100). `references/database-inspection.json` records all columns, constraints, foreign keys, indexes, view definitions, and sample rows. No cancelled registration has an unrevoked ticket. Original strings without timezone are interpreted as campus time, Asia/Kolkata. Preserve original values.

Relationships: college → profiles, organizations and venues; organization → memberships and events; profile → registrations, memberships, notifications, preferences and roles; event → registrations → unique tickets → unique attendance. Events reference a creator and venue. Audit actors reference profiles. The existing `event_registration_stats` view calculates confirmed and waitlisted counts. Existing registration/event and notification/user indexes are retained.

## Architecture and non-destructive changes

Use Next.js App Router, TypeScript, Tailwind, Lucide, Prisma 7, SQLite and Auth.js (`next-auth` v5). Auth.js v5 is currently distributed as a beta; pin its exact version and validate the supported async App Router APIs. Avoid Prisma 8 release candidates. Store the active database in `app/data/convene.db`, separate from the immutable extracted database. Setup copies only when absent. Back up the active DB with SQLite's backup API before each pending migration. Baseline the existing schema; apply additive SQL migrations recorded with checksums in `_prisma_migrations`. Never reset or push the schema.

Add `auth_users` (unique profile mapping, hash, account status, email verification, session version), `auth_accounts` (OAuth), reset/verification tokens, persistent rate limits, event settings (visibility/moderation/requirements), optional organization permission overrides, ticket types and local upload metadata. Existing category strings remain the category vocabulary; do not duplicate them. One default free ticket type can be created lazily per event. Auth.js JWT cookies manage sessions; the account's current status and session version are checked against SQLite on every protected request. Password reset invalidates prior sessions. No automatic seed profile or email linking. Google requires credentials and verified Google emails; email delivery requires tested SMTP configuration. No demo login or default administrator password.

Server services centralize authorization. An authenticated account maps to one non-demo profile. Students cannot self-assign roles. Organizers require membership of an approved organization, checked per operation. Owner/manager/editor/viewer roles have explicit permissions; only owners manage a team, with no self-role changes and no owner removal. Administrators require a separately provisioned platform role. All privileged writes are audited in the same transaction. Public events require published state, approved organization, public visibility and allowed moderation. Private queries always use authenticated identity.

Use Prisma for typed relational reads and ordinary writes. Critical multi-step mutations use `node:sqlite`, prepared statements, foreign keys, WAL, busy timeout and `BEGIN IMMEDIATE`, with bounded busy retries. Capacity and attendance also have database guards. Unique registration and attendance constraints remain in force. Tokens use 256-bit randomness; new ticket credentials are hashes of the presented random credential, with an owned ticket credential retained for QR retrieval. Local uploads are decoded/re-encoded with Sharp, capped and stored under random names outside `public/`.

## Folder layout

`app/src/app/` routes and handlers; `components/` shared UI; `lib/` authentication, authorization, SQLite/Prisma access, validation and services; `prisma/` introspected schema and migrations; `scripts/` setup, migration and trusted administrator provisioning; `tests/` integration/concurrency coverage; `public/design/` cached source imagery; `data/` ignored active database/backups/uploads. Existing application folders remain intact.

## Screen → route mapping

| Stitch screen | Application route |
| --- | --- |
| Student Dashboard | `/dashboard` |
| Discover Events | `/events` (also entry `/`) |
| Event Details | `/events/[id]` |
| Registration & Ticket | `/tickets/[id]` |
| My Events | `/my-events` |
| Student Profile | `/profile` |
| Notifications & Settings | `/notifications`, `/settings` |
| Organizer Overview | `/organizer?org=…` |
| Create New Event | `/organizer/events/new?org=…` |
| Event Manager | `/organizer/events?org=…`, `/organizer/events/[id]/edit` |
| Registration Management | `/organizer/registrations?org=…&event=…` |
| Event Analytics | `/organizer/analytics?org=…` |
| Team & Permissions | `/organizer/team?org=…` |
| System Administration | `/admin` |
| Platform States | `/states`, shared loading/error/empty/not-found components |
| Profile illustration | Static asset, no route |

All 15 requested screen HTML files exist. Six `screen.png` files are 28-byte invalid previews (create, manager, discovery, notifications, team and details). Existing repository screenshots supplement those previews. No separate profile-illustration directory is present; profile image URLs in the HTML are asset references. Both design token documents are preserved; follow the requested wine palette (#6F2B46), Playfair Display/Inter, warm paper surfaces, fine borders and editorial layouts.

## Implementation and validation order

1. Preserve references, inventory designs/schema, establish baseline and backup-safe setup.
2. Build authentication, authorization and transactional services; test isolation and capacity races.
3. Shared student/organizer/admin layouts and responsive components from Stitch.
4. Discovery, dashboard, registration, owned tickets and profile/settings.
5. Organization event lifecycle, participants/CSV, QR check-in, analytics, team and administration.
6. Run types, production build, automated authorization/authentication/database tests, HTTP and browser checks; record actual results.
7. Document local setup, trusted provisioning and persistent Node hosting. Do not deploy SQLite onto ephemeral/serverless hosting.

## Dependencies and limits

SMTP and Google OAuth require external credentials and end-to-end provider testing. Their configuration status must be visible, without claiming delivery. Native SQLite/Sharp dependencies need compatible Node binaries. SQLite serializes writes and needs local persistent disk; run one Node host initially. Seed data may contain semantic inconsistencies despite valid foreign keys; report them without modifying originals. No payment service is needed. Deployment is preparation only under this local repository request.

## Completion evidence

The implementation and route map above are present in `app/`. All 25 integration tests and all five Chrome production workflows pass. See [VALIDATION.md](VALIDATION.md) for executed evidence, source-preservation checks and external-provider/deployment limits. The working database has no automatically provisioned demo or administrator credentials.
