# Muzy deployment

Deploy from the muzy-app repository root to a host capable of running Next.js server routes. PostgreSQL is required. CI is configured for Node 22.

| Variable | Purpose |
|---|---|
| DATABASE_URL | Runtime PostgreSQL connection, server secret |
| DIRECT_DATABASE_URL | Direct migration connection to the same database |
| NEXTAUTH_SECRET | Private random session-signing secret |
| NEXTAUTH_URL | Final HTTPS application origin |
| GOOGLE_CLIENT_ID | Google OAuth client |
| GOOGLE_CLIENT_SECRET | Matching private OAuth secret |

Register the exact application origin followed by `/api/auth/callback/google` in the Google console.

Run `npm ci`, `npx prisma generate`, `npm run build`, then `npm start`. On a new database, apply the committed migrations before deployment. The existing Neon production database was built before Prisma migration history was recorded; its two new additive migrations were applied in the Neon SQL Editor. Reconcile the legacy baseline before running `prisma migrate deploy` against that database. The production build uses webpack because Windows sandbox restrictions prevented Turbopack junction creation.

Check `/api/health` for HTTP 200. It checks required configuration and a database read, but cannot verify Google's callback registration.

Run `npm test` against an explicit disposable local database after migrations. Build and run `npm run test:e2e` with Playwright Chromium installed. The workflow is `.github/workflows/verify.yml`.

The hosted walkthrough must cover Google sign-in, opening a room, sharing with a second account, submitting a track, changing limits, pausing and resuming submissions, blocking and unblocking the track's submitter, voting and actual YouTube playback. Verify updates reach the second browser within the polling interval. `/demo` is a silent sample and does not establish hosted audio playback.


Verify hosted authentication and service readiness before declaring the release complete. The CI workflow is prepared for the GitHub release branch.
