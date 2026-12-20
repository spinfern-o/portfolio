# Ziheng Wang

A personal website built with HTML, CSS, and vanilla JavaScript. Instrument Serif and Familjen Grotesk are self-hosted; their SIL Open Font Licenses are in `public/fonts/`. No production dependencies or frontend build step.

The visual layout follows [Paco Coursey's personal site](https://paco.me/): a narrow text column, compact horizontally scrolling project/experience columns, and system light/dark colors. The footer and its divider are omitted at Ziheng's request. Personal content and the chosen font pairing are Ziheng's; Instrument Serif supplies italic emphasis and Familjen Grotesk supplies headings and body text.

## Run locally

Use Node.js 24, then run:

```sh
npm install
npm run dev
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). The site works without Spotify configuration and displays an unavailable state instead of sample listening data. Only `public/` and the `/api/spotify` route are served.

Edit content in `public/index.html`, styles in `public/styles.css`, and the listening component in `public/script.js`.

## Connect your Spotify account

Spotify's current [app requirements](https://developer.spotify.com/documentation/web-api/concepts/apps) require a Premium account with Web API access. In the [Developer Dashboard](https://developer.spotify.com/dashboard), create a personal app and ensure your listening account is allowed to access it. Visitors do not authorize or sign in to Spotify.

1. Register this exact redirect URI in the Spotify app: `http://127.0.0.1:8888/callback`. Spotify permits explicit loopback IPs; `localhost` is not accepted. See [redirect requirements](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri).
2. Create a private, user-owned [Upstash Redis](https://upstash.com/docs/redis/features/restapi) store. Use its primary REST endpoint and standard read/write REST token, not a read-only token or read-replica URL. The store holds only this account's authorization state and a short-lived refresh lock. A [free tier is available](https://upstash.com/docs/redis/overall/pricing); choose your own plan and do not enable paid upgrades unless wanted. No store is provisioned by this code.
3. Copy `.env.example` to `.env.local` and enter `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN`. Keep these in the local file, not in chat or HTML. The store URL must be the HTTPS `*.upstash.io` endpoint.
4. Run `npm run spotify:connect`. Open the printed Spotify URL yourself and authorize the two read-only permissions: currently playing and recently played. The loopback consent listener closes after completion or three minutes; accepted callbacks have separate bounded token/store requests.
5. The utility initializes the private store and saves a bootstrap refresh token to the ignored `.env.local` file with owner-only permissions, preserving unrelated settings. Restart `npm run dev` and check the listening section while playing music.

The [authorization-code flow](https://developer.spotify.com/documentation/web-api/tutorials/code-flow) runs locally only. No authorization or administration endpoint is published. Spotify can rotate refresh tokens: replacement tokens are saved privately before an access token is used, and a short-lived distributed lock prevents simultaneous refreshes. Cached access tokens are reused until shortly before expiry. The environment refresh token is only an initial bootstrap fallback; the private record takes precedence thereafter. Reconnecting replaces the private record and clears the access-token cache.

Spotify can still expire or revoke authorization. Current [refresh-token documentation](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens) specifies a 180-day lifetime for Dashboard-app refresh tokens. Repeat `npm run spotify:connect` on expiry/revocation, after changing Spotify apps, or if a storage outage interrupts saving a replacement token. If client/store credentials change, update Vercel's environment variables and redeploy as well. Sharing the same app/store between local and production previews shares the authorization state; do not delete the private token record or restore an old token backup.

The widget refreshes about every minute while visible. It shows the current music track, or labels recent music “Last played” when paused/offline. Podcasts, local files, and tracks without usable artwork use the recent-music fallback. Empty history has an honest empty state. Spotify errors clear old track details and show a quiet unavailable state. All other content remains usable.

The endpoint uses 60-second Vercel CDN caching for successful responses, never caches failures, and exposes only track title, artist, artwork, and Spotify link. Each request has a 12-second total upstream budget plus individual call limits. Store outages or refresh-lock contention produce the same quiet unavailable state. Only the owner's data is used. On local previews there is no CDN caching; each refresh calls Spotify. Your displayed music activity is public once the site is deployed.

## Deploy to Vercel

Import this repository into a Vercel project with the **Other** framework preset. `vercel.json` configures `public/` as the static output, with no build command; the root `api/spotify.js` is the Node.js function. Use Node.js 24.

Add all five values from `.env.local` as sensitive server environment variables in Vercel for the intended environments: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN`. The refresh-token seed is optional once the store has been initialized. Then deploy. Never prefix these values with a public/client convention. Do not upload `.env.local`. No Vercel account, Redis account, deployment, or live Spotify connection is created by the repository itself.

Only files in `public/` are public assets. The résumé, design notes, tests, and setup utilities do not belong in that directory. The server function returns public music metadata only. Static-only hosts can serve the page, but the automatic Spotify feature needs the server endpoint or an equivalent backend.

## Checks

```sh
npm test
npm run test:browser
```

Browser tests use an installed Google Chrome through Playwright and a separate test preview on port 4174. If Chrome is unavailable, install it or select another installed Playwright browser in `playwright.config.js`. Tests cover five viewport widths (320–1440px), keyboard navigation and focus retention, reduced motion, self-hosted fonts, music states, stale-state cleanup, safe URLs, and visible-tab polling. Node tests cover the endpoint, private token rotation and caching, lock contention, storage failure, and local setup boundaries with synthetic upstream responses. No real credentials, Redis account, or listening history are needed for tests.

Live account authorization, deployed CDN behavior, and production Spotify access must be checked during deployment.
