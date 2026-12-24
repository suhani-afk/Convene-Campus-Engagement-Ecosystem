# Local runtime and future hosting

No deployment was performed. No AWS CLI or account access is required for any command here. These measurements describe a Windows x64 local build, not an AWS bill estimate or Linux certification.

## Measured footprint (October 23, 2026)

| Item | Bytes | Approximate size |
| --- | ---: | ---: |
| Next standalone traced files | 27,098,799 | 25.8 MiB |
| Complete packaged application, including traced runtime modules, assets, migrations, bootstrap and preserved initialization fixture | 33,160,368 | 31.6 MiB |
| Public assets | 3,265,259 | 3.11 MiB |
| All category/event cover assets and provenance manifest | 1,796,425 | 1.71 MiB total |
| Preserved initialization SQLite fixture | 1,560,576 | 1.49 MiB |
| Active local migrated database including samples and pre-existing local data | 2,150,400 | 2.05 MiB |
| Server Windows working set during brief packaged-runtime smoke check | 79,880,192 | 76.2 MiB |

The visual refresh adds 114 original event-specific illustrated WebPs (1,639,208 bytes total; largest 16,930 bytes), plus their provenance manifest. The 12 previous category assets remain because the normal database still references them. The isolated presentation database is 2,236,416 bytes (2.13 MiB) and is excluded from the production artifact together with its credentials, uploads and configuration. No demo administrator credentials or accounts are packaged. See [local demo walkthrough](LOCAL_DEMO_WALKTHROUGH.md).

The active database figure includes existing data, so it is not a claim that all those bytes belong to demo rows. The optional sample dataset adds 16 users / 48 events / 160 experiences / 8 projects / 8 opportunities / 16 endorsements; it is not required at runtime. A final rebuild can change artifact bytes slightly; `app/test-results/production-size.json` is the authoritative generated measurement. Runtime size includes installed **traced application modules**, not the Node executable, operating system, database growth, uploads, logs or backups. Full source `node_modules`, build caches and dev tools are deliberately excluded from the package.

Memory was measured on one cold local server after health, events, login, a WebP and unauthorized private-calendar requests. It is not a peak/concurrency test. Plan a small host with room for Node, SQLite, native image processing, the operating system and filesystem cache; approximately 1 GiB of host memory is a reasonable starting validation target, not a proven production minimum. Build on a separate workstation/CI machine where possible; production build memory can exceed serving memory.

## Reproduce the package

From `app`:

```powershell
npm run build
npm run package:production
node scripts/smoke-standalone.mjs
```

The package is written to a fresh ignored `test-results/runtime-TIMESTAMP` directory. It includes `.next/standalone`, public assets, `.next/static`, migration SQL, `migrate.mjs`, `start-standalone.mjs`, dotenv and a **schema-only initialization database generated from the baseline migration**. It excludes `.env*`, active `data`, AWS credentials, Git metadata, test outputs, source/design archives and all supplied sample people, events, registrations and tickets. Nothing is uploaded. The smoke test checks for accidentally packaged environment files, initializes a temporary SQLite database, runs migrations, requests health/events/login/a cover, checks private-calendar authentication and stops only its own child process tree. Reports and database artifacts are ignored by Git.

Build again on Linux for the intended CPU architecture before future hosting: native Argon2/sharp and traced dependencies must match the target. Do not copy the Windows artifact directly to a Linux instance. Run a Linux smoke test with representative image uploads, login and registration before publishing anything.

The production entry point inside the generated runtime is `node scripts/start-standalone.mjs`. Supply `AUTH_SECRET` through a protected host environment (random, at least 32 characters), `AUTH_URL`, `HOSTNAME`, `PORT`, and `DATABASE_URL=file:/absolute/persistent/path/convene.db`. On first startup of the clean production database, also supply `CONVENE_COLLEGE_NAME` and `CONVENE_COLLEGE_CITY` for the real campus; signup requires a college. The bootstrap inserts that campus as non-demo only if the colleges table is empty. No secrets or sample identities are bundled. The bootstrap copies the schema-only fixture only when the chosen database is absent, backs up and applies pending migrations, then runs the standalone server. Existing databases are never reset. Do not point a rehearsal at a production database. PostgreSQL adapters remain available in source, but this lean bootstrap deliberately targets SQLite.

## Storage controls

| Environment setting | Default |
| --- | --- |
| `UPLOAD_MAX_BYTES` | 122,880 bytes per optimized image |
| `UPLOAD_USER_BYTES` | 10 MiB per authenticated user |
| `UPLOAD_TOTAL_BYTES` | 100 MiB total |
| `UPLOAD_DISK_HEADROOM_BYTES` | 256 MiB free space reserved on the local database volume |

Images are decoded and re-encoded, normally at up to 1280 px / avatar 320 px, with a smaller fallback. Posters target 120 KB and avatars target 50 KB where quality permits; the configured optimized-file limit is enforced. Original files are not retained as duplicate derivatives. Existing type, input-byte and pixel limits still apply. Metadata quota checks and file creation run within the serialized write operation, with cleanup if saving fails. Public retrieval requires a linked visible event, avatar or authorized/published project. Large videos, repositories and project archives use external links.

Use a persistent volume for the **whole writable data directory**, including SQLite sidecars, uploads and backups. SQLite and uploads must survive application replacement. Keep migrations and immutable assets in the runtime directory. Avoid multiple independent SQLite hosts; begin with a single application process/host and measure contention before scaling. No Redis, search server, recommendation service, queue or continuously running worker is introduced. Lists and scoring candidates are bounded; browser pages do not continuously poll.

## Future backup/log/artifact policy

Before a future deployment, configure a host-level policy retaining seven successful daily encrypted backups and two known-good release artifacts. Include SQLite (using SQLite's backup API or an appropriate consistent snapshot) and the corresponding upload files. Verify integrity and a restore before pruning old snapshots. Keep migration backups until the migration and restoration rehearsal pass. Never delete current records, evidence or uploads merely to meet a size budget. Backups contain private student data and need restricted access.

Configure the future process supervisor to rotate logs by size (for example 5 MiB, three retained files), avoid request-body/secrets logging and expire build/test artifacts outside the production host. These retention policies are documented requirements for future host setup; no background maintenance service or AWS settings were created here. Local timestamped package/test artifacts can accumulate while developing; retain only the packages/reports needed for review. Source archives remain preserved in the repository and are excluded from runtime packaging.

## Costs to verify before any future AWS work

There is **no guarantee of free hosting**. Confirm the actual account's eligibility, remaining credits, applicable usage allowances, region, expiry and taxes before authorizing deployment. Check compute uptime, operating-system storage, persistent data volume, snapshots/backups, public IPv4, outbound traffic, DNS/domain, TLS/load-balancer choices, logging and image bandwidth. Avoid introducing load balancers, managed databases, NAT gateways, paid APIs or always-on ancillary services without explicit cost review. A single eligible small host with SQLite is the simplest future validation shape; no particular AWS instance or paid resource has been selected or provisioned.

Budget alarms are useful visibility but should not be treated as spending caps. Confirm how the application will stop or remain local if allowances are unavailable. Use localhost until that separate future review is complete.
