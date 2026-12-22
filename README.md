# Muzy

Shared YouTube listening rooms. Listeners build and rank the queue; the host starts and controls playback.

**Live app:** [muzy-pi.vercel.app](https://muzy-pi.vercel.app)  
**No-login demo:** [muzy-pi.vercel.app/demo](https://muzy-pi.vercel.app/demo)

## The journey

1. Try the silent sample queue without an account: upvote, downvote, pause submissions, advance a track and reset.
2. Sign in with Google, open a host room and share its link.
3. Listeners open the link, add YouTube videos and vote tracks up or down. The highest-scoring track leads the queue.
4. The host starts the top track. Listeners choose **Join playback** to enable video and audio on their device. Playback position and pause state follow the host; room state refreshes every four seconds and on reconnect.
5. The host can cap pending tracks per listener, pause submissions, block a participant, remove tracks and advance playback.

Each listener has one upvote, downvote or no vote per track. Playback commands have an idempotency key and lock the host row, so a repeated or competing advance cannot skip a track. Browsers may require a click on the YouTube player before sound starts. The room uses a large video stage, visible action feedback, responsive layouts and reduced-motion support. The add-track panel uses the MIT-licensed [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs) card; its license is included with the vendored component.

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
