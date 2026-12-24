# Convene: Campus Engagement Ecosystem

Next.js 16 App Router, React, TypeScript, Tailwind, Prisma 7, SQLite and Auth.js. The interface follows the supplied Stitch designs, including wine `#6F2B46`, Playfair Display/Inter, warm paper surfaces and editorial layouts.

The current AWS demonstration at **https://40.192.35.106/** serves the isolated walkthrough data on the original HTTPS site and port. The earlier live database remains preserved; see the [AWS deployment and rollback guide](docs/AWS_DEPLOYMENT.md).

## Local setup

For the isolated student/organizer/administrator presentation environment, follow the [local demo walkthrough](docs/LOCAL_DEMO_WALKTHROUGH.md). It runs on port 3001 with its own database, uploads, random credentials and session cookies; normal account data stays separate.

Requires **Node.js 24 LTS** and npm. From the workspace:

```powershell
cd EventSphere
npm run setup
npm run dev
```

Open **http://localhost:3000/events**. If already in `EventSphere`, omit the first command. From `app/`, run `npm ci`, `npm run setup`, then `npm run dev`.

Setup copies the source database **only when the active database is missing**, creates `app/.env` with a random authentication secret, backs up before pending migrations, applies additive migrations and generates Prisma Client. Re-running setup preserves existing records. Secrets, active databases, uploads and test artifacts are ignored by Git.

Create your own account at `/signup`. **There are no default passwords or administrator credentials.** Fictional seeded profiles cannot sign in or be claimed by matching names/emails. New accounts start with their own private history.

## Implemented workflows

The local experience extension adds My Journey, Experience Passport, Your Grove, explainable recommendations, opportunities, continuing projects/showcase, feedback, leaderboards and a calendar. Read [feature and verification instructions](docs/EXPERIENCE_PLATFORM.md) and the [measured runtime report](docs/RUNTIME_FOOTPRINT.md). From `app`, optional fictional samples are seeded with `npm run demo:growth`; no demo login accounts are created. This extension has not been deployed.

- Student signup, Argon2id password login, Auth.js session cookies and logout, with current account status/session-version checks on protected requests.
- Database-backed event discovery, search, college/organization/category/date filters, sorting and pagination; publication, approval, visibility and moderation checks.
- Personal dashboard, recently discovered events, event history, profile/avatar editing, in-app notifications and preferences.
- Eligibility/deadline/capacity checks, atomic registration, duplicate prevention, cancellation, private tickets, QR downloads, printing and calendar downloads.
- Approved organization workspaces: creation, drafts, editing, publication, unpublication, cancellation/completion, participant search, permitted CSV exports and QR attendance.
- Database-driven trends, category charts, capacity and attendance metrics; empty states for new organizations.
- Owner-managed teams, scoped roles and permission overrides; in-app notification when an existing real account is added.
- Account administration, suspension/restoration, platform role assignment/revocation, organization approval, event moderation, campus totals and audited privileged changes.
- Image uploads with size, type and pixel limits, decoding/re-encoding, safe names and access-controlled retrieval.

[The technical assessment](docs/IMPLEMENTATION.md) maps every Stitch screen to its route and documents the schema, relationships and implementation decisions. Six source PNGs were invalid; their HTML and repository screenshots supplied the visual references. There is no separate profile-illustration directory in the ZIP.

## Trusted administrator provisioning

Create a real account through `/signup`, then use a trusted terminal on the database host:

```powershell
cd app
npm run admin -- --email your-real-account@college.edu --grant-admin
```

Only an existing active **non-demo authenticated account** is eligible. The command records an audit entry. Do not expose this operator command through HTTP. Sign in normally and open `/admin`. Administrators cannot edit their own platform privileges in the application.

Students request an organization at `/organizer`. An administrator must approve it before publication. Owners add existing accounts as managers, editors or viewers and control event, participant, attendance and analytics permissions. Self and owner permission changes are blocked. Organization membership is checked per request; a platform role by itself never grants access to another organization.

To explicitly give a real account ownership of an existing seeded organization for local demonstration:

```powershell
npm run admin -- --email your-real-account@college.edu --grant-owner ORGANIZATION_UUID
```

Select an organization ID from the database inspection. This creates an explicit audited membership; it never links or converts a demo profile. Nothing is provisioned automatically.

## Configuration and external providers

See `app/.env.example`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Defaults to `file:./data/convene.db`, relative to `app/`; use an absolute persistent path in production |
| `AUTH_SECRET` | Random local secret generated by setup; persist a strong secret in production |
| `AUTH_URL` | Exact application origin; HTTPS in production |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Optional Google OAuth; callback is `AUTH_URL/api/auth/callback/google` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Optional reset and verification email delivery |
| `REQUIRE_EMAIL_VERIFICATION` | Enable only after testing SMTP delivery |

**No SMTP or Google credentials were supplied.** Single-use reset/verification token handling is implemented; real email delivery and Google sign-in require configuration and provider testing. Recovery is disabled in the UI when SMTP is absent. Event updates are delivered in-app; general event email delivery is not implemented. Google requires a verified provider email and does not silently link existing accounts. Google-created profiles initially have no college and need operator assistance for college-specific access.

For trusted operator recovery without SMTP, `npm run admin -- --email ACCOUNT --reset-password-stdin` reads a new password from **stdin**, hashes it and invalidates old sessions. Use a secure prompt or secret manager; never place passwords in command arguments or source files.

Auth.js is pinned at `5.0.0-beta.32`, its current v5 distribution, to use the supported async App Router APIs. Targeted overrides patch Nodemailer, deepmerge-ts and mysql2 advisories; SMTP itself remains untested without a provider. Dependency versions are locked.

## Database and source preservation

| Resource | Location |
| --- | --- |
| Unchanged extracted source DB | `references/convene_sqlite_kit/convene.db` |
| Active working copy | `app/data/convene.db` |
| Timestamped backups | `app/data/backups/` |
| Local uploads | `app/data/uploads/` |
| Original Stitch HTML/designs | `references/stitch_convene_campus_engagement_platform/` |
| Cached original imagery/fonts | `app/public/design/`, `app/public/fonts/` |
| Schema/design inventories | `references/database-inspection.json`, `design-inventory.json`, `asset-download-report.json` |

The original 14 tables and all supplied records are retained. Additions cover real auth/OAuth identities, reset/verification tokens, durable rate limits, event settings, member permissions, free ticket types/credentials, uploads and personal view history. Auth.js manages encrypted JWT session cookies, with a persistent account/session-version check. Existing sample roles never grant authentication.

```powershell
cd app
npm run db:migrate
npm run db:inspect
```

The runner uses `prisma/migrations/` SQL and `_prisma_migrations` checksums, backs up before pending migrations, and never resets or blindly pushes a schema. `db:inspect` checks ID values before repairing Prismaâ€™s nullable interpretation of the source `TEXT PRIMARY KEY` columns. Review introspection changes. Never run `prisma migrate reset` against these databases.

Connections enforce foreign keys and busy timeouts; the working DB uses WAL. Multi-step writes use `BEGIN IMMEDIATE` and bounded retries. Database capacity/attendance triggers and existing unique constraints provide additional guards. New QR credentials use 256 random bits; a hash is used for lookup, while the owned credential remains available for QR retrieval. Treat the database, backups and tickets as sensitive. Source timestamps without offsets are interpreted as IST; new event times are normalized to UTC.

## Verification commands

```powershell
npm run typecheck
npm test
npm run test:browser
npm run build
npm start
```

The integration suite uses temporary database copies, including independent-process capacity and check-in races. Browser tests use **their own** `app/test-results/browser-qa.db` and port **3100**, with installed Google Chrome. Change `channel` in `app/playwright.config.ts` for another supported browser. These tests never add accounts to the active development database.

Reports and screenshots are under ignored `app/playwright-report/` and `app/test-results/`. [Validation notes](docs/VALIDATION.md) record the actual executed results and limitations. Run `npm run format` inside `app/` to format authored code.

## Deployment

For Netlify, follow [the deployment guide](docs/NETLIFY.md). The root
`netlify.toml` builds `app/` with the Next.js adapter. Netlify Database and
Netlify Blobs provide persistent records and uploads.

### Node.js or Docker

Use a long-lived Node 24 host with persistent local storage, HTTPS at a reverse proxy, a stable authentication secret, restricted filesystem permissions and regular off-machine backups. Mount the **whole data directory**, including SQLite WAL files and uploads. Do not put writable SQLite/uploads on an ephemeral serverless filesystem. Start with one host; multi-host operation requires a different storage strategy and load validation.

The included Docker configuration uses a non-root Node 24 runtime and named persistent data volume:

```powershell
# Run setup first, then set deployment values in app/.env.
docker compose up --build -d
```

Startup copies the source DB only for an empty volume, checks the secret, backs up and migrates, then starts Next.js. Configure HTTPS in front of the container. Docker execution is not claimed tested unless recorded in the validation notes. For manual Node deployment, run setup/migrations before `npm start`.

Before institutional use, test the real identity/email providers, backup restoration and expected load; publish the institutionâ€™s privacy/retention/contact policies; review the pinned auth beta and dependency overrides. This deliverable does not claim completed production operations.

## Structure

`app/src/app/` contains pages and handlers; `components/` shared UI; `lib/` auth, validation, authorization, queries and services. `app/prisma/`, `scripts/` and `tests/` contain migrations, setup/operator tools and verification. `references/` retains original supplied materials. The incomplete legacy `frontend/` and `backend/` are preserved. Their original documentation is [LEGACY_README.md](docs/LEGACY_README.md); its MongoDB/Vite instructions do not describe the new application. The old root demo is available as `npm run legacy:demo`.

