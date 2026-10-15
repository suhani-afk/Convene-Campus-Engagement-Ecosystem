# Executed validation

Verified on **15 October 2026, Asia/Kolkata**, using Node.js 24.14.0 on Windows.

| Check | Executed result |
| --- | --- |
| Next.js 16.4.0 production build | Passed, including the built-in TypeScript check; all application routes emitted successfully |
| `npm test` | **25 passed, 0 failed, 0 skipped** after the final analytics timezone correction |
| `npm run test:browser` | **5 passed** against the optimized production application in installed Google Chrome |
| `npm audit --audit-level=moderate` | **0 reported vulnerabilities** for the locked application dependencies |
| `prisma migrate status` | Three migrations found; database schema up to date |
| Original data preservation | Every supplied row in all 14 original tables remains unchanged in the active working copy |
| SQLite integrity | `integrity_check=ok`; zero foreign-key violations |
| Active authenticated accounts | Zero; browser/integration accounts exist only in isolated test databases |

## Integration and concurrency coverage

The 25 integration tests cover preservation, repeatable migrations, integrity, Argon2id login and rejection, seed-profile isolation, inability to self-register privileged roles, student/organizer/admin restrictions, cross-organization access, team self-escalation, event creation/editing/publication and invalid input, public/private/moderated/unapproved event policy, duplicates, deadlines, eligibility, private tickets/history, cancellation and credential rotation, attendance, reset-token expiry/replay, session invalidation, suspension, preferences, profile persistence, view history, real analytics, campus-date grouping, CSV formula escaping, same-origin checks and audit entries.

The last-seat test starts **four independent Node processes** against one SQLite file and a one-seat event. Exactly one registration succeeds; the confirmed count remains one. A direct insert is also rejected by the capacity trigger.

The check-in race starts two independent processes using the same valid credential. Exactly one succeeds and exactly one attendance row exists. Invalid, cancelled, wrong-event, duplicate and unauthorized ticket checks are also exercised.

Integration fixtures are written to temporary database copies, never the active application DB.

## Browser workflows

1. Public discovery, real search results, empty results, loaded images, desktop and 390px mobile layouts without horizontal overflow.
2. Actual signup and login; new private profiles retain only student access and start with empty personal history.
3. Registration through the UI; owned QR/calendar endpoints; image upload and avatar update; HTTP-only/SameSite session cookie checks; notifications; logout and protected-route redirection. A second account is denied the first account’s QR and uploaded private image.
4. Event publication from the full organizer form and successful edit-route navigation; overview; participant CSV; actual QR-credential check-in; analytics; addition of an existing team account; administrator UI; mobile organizer layout.
5. HTTP rejection of missing sessions, forged origins and non-admin operations; denial of participant export to a viewer; visibly disabled recovery when SMTP is absent.

Browser tests build the production application, start it on port 3100 and create `app/test-results/browser-qa.db` from the supplied database. That file is isolated from `app/data/convene.db`. The test server is stopped by Playwright after the run.

The initial browser runs found and led to fixes for ambiguous form labels and SQLite’s null-prototype row serialization at the React server/client boundary. The final complete production run passes all five workflows. A late-night analytics date grouping issue was corrected and covered by the final integration run.

## Visual review and artifacts

The 20 existing repository screen references were reviewed together in `references/design-contact-sheet.png`, alongside the exported HTML/design tokens and available ZIP previews. Invalid source PNGs are documented in the technical assessment. All referenced source photos and both fonts are cached locally; the final asset download report has zero failures.

Generated browser screenshots were inspected for the discovery desktop/mobile views, organizer desktop/mobile views, ticket and administration. They preserve the wine/cream palette, Playfair/Inter hierarchy, fine borders, shared cards and responsive navigation. Live values and forms replace the reference designs’ fictional counters and inactive controls; layouts are practical adaptations rather than pixel-identical screenshots.

Current local artifacts:

- `app/test-results/screenshots/discover-desktop.png`
- `app/test-results/screenshots/discover-mobile.png`
- `app/test-results/screenshots/ticket-desktop.png`
- `app/test-results/screenshots/organizer-desktop.png`
- `app/test-results/screenshots/organizer-mobile.png`
- `app/test-results/screenshots/admin-desktop.png`
- `app/playwright-report/index.html`
- `docs/data-preservation.json`

The extracted reference database SHA-256 matches the `convene.db` entry inside the original ZIP:

`203b7224e7c69c8220723926f42ceb88cda8a07a157c319bc460a15b506739fa`

## Explicit verification limits

Netlify deployment verified on 15 October 2026 at
https://convene-784.netlify.app. Netlify's Linux production build passed and
deploy `6ad1025a8e3c8b97f1c366c3` was published successfully with the database
baseline. The live `/api/health` returned HTTP 200 and `{"status":"ok"}`;
`/events`, `/login`, and `/signup` returned HTTP 200 with page content.
The final local integration suite passed **33 tests**, including the Netlify
baseline and private Blobs upload/read/delete and collision handling. The app
uses managed PostgreSQL and a site-wide Blobs store. Authenticated browser
workflows and real uploads on the public deployment have not been exercised.
This deployment used Netlify's ZIP build API; Git continuous deployment
has not been connected.

- No SMTP or Google credentials were provided. Live provider delivery and OAuth sign-in were **not** tested or claimed operational. Password-reset token validation/replay/session invalidation were tested without pretending to deliver an email. General event email delivery is not implemented; in-app notifications work.
- The browser suite tests credential entry and actual attendance writes. Physical camera/BarcodeDetector scanning and a physical printed ticket were not exercised; unsupported browsers show the credential-entry fallback.
- Docker configuration and persistent-host deployment guidance are prepared. No Docker build, load test or off-machine backup restoration was executed.
- Trusted operator CLI provisioning/recovery instructions are provided. No administrator was provisioned into the active development DB.
- The existing incomplete React/Express scaffold remains preserved and is not used by the new application.
- Auth.js v5 remains a pinned beta dependency. Provider integration, backup restoration, institutional policy text and expected deployment load need validation before institutional production use.
