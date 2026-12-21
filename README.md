# Muzy

Shared music queues for a host and their listeners. Listeners add YouTube tracks and vote; the host decides when to advance playback.

**Live app:** [muzy-pi.vercel.app](https://muzy-pi.vercel.app)  
**No-login demo:** [muzy-pi.vercel.app/demo](https://muzy-pi.vercel.app/demo)

## The journey

1. Try the silent sample queue without an account: vote, pause submissions, advance a track and reset.
2. Sign in with Google, open a host room and share its link.
3. Listeners add tracks and vote. The queue refreshes on a ten-second interval and on reconnect.
4. The host can cap pending tracks per listener, pause submissions, block a participant and advance playback.

Votes are unique per listener and track. Playback commands have an idempotency key and lock the host row, so a repeated or competing advance cannot skip a track. The room and demo include focused motion with reduced-motion support.

## Stack and local setup

Next.js 16, React 19, TypeScript, NextAuth, Prisma 5 and PostgreSQL. Use Node 22.

```bash
npm ci
npm run dev
```

Set `DATABASE_URL`, `DIRECT_DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in a private `.env.local`. Register `https://<your-origin>/api/auth/callback/google` with Google. The runtime uses the pooled PostgreSQL URL; migrations use a direct URL.

## Verification and deployment

```bash
npm run typecheck
npm run build
npm run test:e2e
```

`npm test` requires an explicit disposable local PostgreSQL database and will refuse a remote URL. Vercel runs `npm ci` and `npm run build`. Production secrets are set in Vercel; `.vercelignore` excludes local environment files from uploads. Check `/api/health` and the [deployment notes](docs/deployment.md) before promoting a release.
