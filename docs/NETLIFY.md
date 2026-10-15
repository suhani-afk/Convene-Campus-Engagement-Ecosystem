# Deploy Convene on Netlify

The root `netlify.toml` builds the Next.js application in `app/` using Node.js
24 and `@netlify/plugin-nextjs`. Deploy through Netlify's Linux build system so
native dependencies are built for the serverless runtime.

## Persistent database and uploads

The deployed project uses Netlify Database (PostgreSQL) and a private site-wide
Netlify Blobs store named `convene-uploads`. SQLite and local upload files are supported for
local development and persistent Node.js hosts; Netlify functions require
external storage.

Netlify supplies `NETLIFY_DB_URL` to the build and serverless runtime. The
baseline in `app/netlify/database/migrations/` creates the schema and imports
only supplied demo data immediately before publication. Applied migrations are
tracked by Netlify; add new migrations instead of rewriting the baseline.

For an external PostgreSQL provider, use its pooled connection URL. TLS
certificate validation stays enabled. Supply `DATABASE_SSL_CA` as a PEM
certificate when the provider requires its own CA.

For an external database, initialize it once from a trusted terminal in `app/` with
`DATABASE_URL` (and `DATABASE_SSL_CA`, if needed) supplied securely in the
process environment:

```powershell
npm run db:postgres:init
```

Initialization imports the supplied demo records from a migrated temporary copy
of the reference database. It does not export the active local database, local
accounts, or secrets. It runs in a transaction, refuses existing application
tables, and records a checksum so rerunning the same version is safe. Application
tables use row-level security without browser policies; the server connection
must have the privileges needed to operate those tables. Never expose database
credentials or the storage service key to browser clients.

## Netlify environment

In the `convene-784` project's environment settings, configure these variables for
the production context. Application variables must be available to **Functions**;
setting them only in `netlify.toml` does not make them available at runtime.

| Variable | Value |
| --- | --- |
| `NETLIFY_DB_URL` | Supplied automatically by Netlify Database; takes precedence over `DATABASE_URL` |
| `DATABASE_URL` | Only needed when using an external PostgreSQL provider |
| `DATABASE_SSL_CA` | Provider CA certificate, if needed |
| `AUTH_SECRET` | A strong random secret of at least 32 characters, stable across deploys |
| `AUTH_URL` | The project's exact public HTTPS origin, or its configured custom domain |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `UPLOAD_STORAGE` | `netlify` for persistent Netlify Blobs uploads |
| `REQUIRE_EMAIL_VERIFICATION` | `false` until SMTP delivery is configured and tested |
| `AWS_LAMBDA_JS_RUNTIME` | `nodejs24.x`; set through the UI, CLI, or API |

Supabase Storage remains optional for other PostgreSQL hosts; see its server-only
settings in `app/.env.example`. Google OAuth and SMTP variables are optional. Configure
Google's callback for the deployed origin before enabling Google sign-in.
Use separate databases, buckets, and environment values for deploy previews if
you enable them; previews should not write to the production database.

## Build and verify

Build the source on Netlify using its source ZIP build API, or connect the project
to the repository and branch containing the application and root `netlify.toml`.
The configured base directory is `app`, build command is
`npm run build`, and publish directory is `.next` relative to `app`. Use the
Next.js adapter rather than a static drag-and-drop deployment. Keep secrets,
active SQLite databases, uploads, and test artifacts out of Git.

After database initialization and environment setup, trigger a production build.
Environment changes require a new deploy. Verify all of the following at the
published URL:

- `/api/health` returns HTTP 200 and `{"status":"ok"}`.
- `/events` loads database-backed discovery and search.
- Signup, login, registration, and private ticket access work.
- An uploaded profile image remains available after another deployment.

There are no default administrator credentials. After creating a real account,
use the trusted `npm run admin -- --email YOUR_ACCOUNT --grant-admin` command
with the production database environment to provision an administrator.

The project URL is https://convene-784.netlify.app. A linked local CLI session
does not configure Git-based continuous deployment; source changes need a new
source upload unless a repository is connected later.

## References

- [Netlify environment variables for functions](https://docs.netlify.com/build/functions/environment-variables/)
- [Netlify functions runtime configuration](https://docs.netlify.com/build/functions/configuration/)
