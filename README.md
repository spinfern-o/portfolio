# Ziheng Wang

A personal website built with HTML, CSS, and vanilla JavaScript. Instrument Serif and Familjen Grotesk are self-hosted; their SIL Open Font Licenses are in `public/fonts/`. No production dependencies or frontend build step.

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
2. Copy `.env.example` to `.env.local` and enter your app's `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`. Keep these in the local file, not in chat or HTML.
3. Run `npm run spotify:connect`. Open the printed Spotify URL yourself and authorize the two read-only permissions: currently playing and recently played. The loopback listener closes after completion or three minutes.
4. The utility saves your refresh token to the ignored `.env.local` file with owner-only permissions, preserving unrelated settings. Restart `npm run dev` and check the listening section while playing music.

The [authorization-code flow](https://developer.spotify.com/documentation/web-api/tutorials/code-flow) runs locally only. No authorization or administration endpoint is published. If access is revoked or your credentials change, repeat setup.

The widget refreshes about every minute while visible. It shows the current music track, or labels recent music “Last played” when paused/offline. Podcasts, local files, and tracks without usable artwork use the recent-music fallback. Empty history has an honest empty state. Spotify errors clear old track details and show a quiet unavailable state. All other content remains usable.

The endpoint uses 60-second Vercel CDN caching for successful responses, never caches failures, and exposes only track title, artist, artwork, and Spotify link. Requests have timeouts. Only the owner's data is used. On local previews there is no CDN caching; each refresh calls Spotify. Your displayed music activity is public once the site is deployed.

## Deploy to Vercel

Import this repository into a Vercel project with the **Other** framework preset. `vercel.json` configures `public/` as the static output, with no build command; the root `api/spotify.js` is the Node.js function. Use Node.js 24.

Add `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SPOTIFY_REFRESH_TOKEN` from your local configuration as sensitive server environment variables in Vercel for the intended environments, then deploy. Never prefix them with a public/client convention. Do not upload `.env.local`. No Vercel account, deployment, or live Spotify connection is created by the repository itself.

Only files in `public/` are public assets. The résumé, design notes, tests, and setup utilities do not belong in that directory. The server function returns public music metadata only. Static-only hosts can serve the page, but the automatic Spotify feature needs the server endpoint or an equivalent backend.

## Checks

```sh
npm test
npm run test:browser
```

Browser tests use an installed Google Chrome through Playwright. If Chrome is unavailable, install it or select another installed Playwright browser in `playwright.config.js`. Tests cover five viewport widths (320–1440px), keyboard navigation, reduced motion, self-hosted fonts, music states, stale-state cleanup, safe URLs, and visible-tab polling. Node tests cover the endpoint and local setup boundaries with synthetic Spotify responses. No real credentials or listening history are needed for tests.

Live account authorization, deployed CDN behavior, and production Spotify access must be checked during deployment.
