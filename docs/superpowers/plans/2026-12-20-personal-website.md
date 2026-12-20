# Personal Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build Ziheng Wang's personal website with an editorial opening, concise personal details, selected projects, and automatic Spotify activity.

**Architecture:** Serve plain HTML, CSS, self-hosted fonts, and one browser JavaScript file from `public/`. A JavaScript Vercel function at `api/spotify.js` securely fetches and normalizes the owner's listening activity. Node's standard library supplies tests, a local preview server, and a local-only authorization utility; no production dependencies.

**Tech Stack:** HTML, CSS, vanilla JavaScript modules, Node.js 24, Vercel; browser testing with available Playwright tooling.

**Spec:** `docs/superpowers/specs/2026-12-20-personal-website-design.md`

## Global Constraints

- HTML, CSS, and vanilla JavaScript; no frontend framework.
- Instrument Serif paired with Familjen Grotesk, self-hosted with licenses.
- Personal information precedes selected projects; contact and social links close the page.
- Automatically display the owner's Spotify listening activity.
- Interests: soccer, chess (peak rating 1500), Brawl Stars (reached top 200 globally).
- Keep Spotify credentials exclusively on the server; no fabricated listening data.
- One responsive page, accessible with keyboard and reduced-motion preferences.
- No CMS, blog, project-detail pages, analytics, or theme picker. The user subsequently authorized a private token store for Spotify; see Task 4.

## Review Focus

- Spotify returns paused, empty, local, or podcast playback: show recent music or an honest empty state.
- Upstream timeout, invalid credentials, or rate limiting: bounded requests, quiet unavailable state, no credential disclosure.
- A previously populated music component receives empty/error data: remove stale track links and artwork.
- A hidden tab becomes visible: resume updates without accumulating timers or overlapping requests.
- Static hosting serves the project: only public assets are published, never environment files, scripts, résumé, or internal docs.

## Files and interfaces

- `package.json`: ESM, Node 24, `test`, `dev`, and `spotify:connect` commands; no production dependencies.
- `api/spotify.js`: default Vercel `(req, res)` handler. GET returns `{status:"playing"|"recent",track:{title,artist,url,image}}`, `{status:"idle"}`, or `{status:"unavailable"}`. Other methods return 405. Browser cache disabled; successful data uses 60-second CDN cache, failures are not cached.
- `public/index.html`, `public/styles.css`: complete semantic page and responsive visual design.
- `public/script.js`: fetch `/api/spotify`, update the listening component through textContent and safe URLs, poll every 60 seconds while visible.
- `public/fonts/*`, `public/favicon.svg`: font assets/licenses and simple initials favicon.
- `scripts/dev.mjs`: local HTTP server serving only public assets and the Spotify endpoint, bound to loopback.
- `scripts/spotify-connect.mjs`: local-only OAuth setup with state validation, read-only scopes, loopback callback, bounded exchange, writes `.env.local` without exposing tokens in output.
- `tests/spotify.test.js`: Node tests using synthetic Spotify responses at the external fetch boundary.
- `tests/site.spec.js`: browser checks for responsive layout, keyboard navigation, links, and music state transitions.
- `vercel.json`, `.env.example`, `.gitignore`, `README.md`: publish `public/`, provide configuration/setup guidance, ignore secrets and local artifacts.

### Task 1: Secure Spotify endpoint

**Interfaces:** Produces the `/api/spotify` JSON contract above. Consumes `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` from environment variables. Only fixed Spotify HTTPS URLs are fetched.

- [x] Write `tests/spotify.test.js` first. Assert literal public payloads for playing and recent music, including title/artist/image/link; paused/204/podcast/local/missing-artwork playback uses recent music; empty history gives idle; missing config, upstream 401/429/500, malformed data, network errors give unavailable without raw upstream data or tokens. Assert unsupported methods return 405 and caching differs for success/failure.
- [x] Run `node --test tests/spotify.test.js`; expect failure because the endpoint is missing.
- [x] Add minimal ESM package configuration, `.gitignore`, environment example, and implement `api/spotify.js` using native fetch, URLSearchParams, a short timeout, and a strict public response projection. No shared mutable token cache or generic API client.
- [x] Run `node --test tests/spotify.test.js`; expect all tests to pass.
- [x] Commit the task after verification.

### Task 2: Personal page and music component

**Interfaces:** Consumes Task 1's JSON contract. Produces public static assets and browser behavior; the page must remain readable without JavaScript or a configured Spotify account.

- [x] Write browser checks in `tests/site.spec.js`: supplied content and navigation exist; no horizontal overflow at 1440/1024/768/390/320 widths; Tab exposes the skip link and reaches real links; reduced motion is respected; playing → recent → idle/unavailable clears stale links/images; HTML-like titles render as text; unsafe track/artwork URLs are rejected; hiding/resuming the page stops/resumes polling without overlap.
- [x] Run the browser suite against a temporary static preview; expect failure for the missing page/music component. Use controlled route fixtures instead of a real account.
- [x] Build `public/index.html` and `public/styles.css`: warm paper, charcoal ink, muted red accent, generous editorial serif opening, compact overview grid, short work timeline, two numbered project rows, and strong serif contact close. Include all approved copy and real contact/project links. Use no stock screenshots or invented achievements.
- [x] Download Latin WOFF2 for Instrument Serif regular/italic and Familjen Grotesk variable normal plus upstream OFL license files into `public/fonts/`; preload only critical normal faces. Add metadata, an initials favicon, semantic landmarks, focus styles, and reduced-motion CSS.
- [x] Implement `public/script.js`: update a small fixed listening component, validate external URLs, set text with textContent, clear old state before applying new data, bounded fetch, visible-tab polling with a single timer and in-flight guard.
- [x] Run the browser suite; expect all checks to pass. Inspect desktop/mobile screenshots and fix material layout/readability problems.
- [x] Commit the task after verification.

### Task 3: Local preview, connection setup, and handoff

**Interfaces:** Consumes `public/`, the default endpoint handler, and the three Spotify environment variables. Produces `npm run dev`, `npm run spotify:connect`, and a Vercel deployment-ready project; do not deploy or authorize accounts automatically.

- [x] Write Node integration tests that start the local preview and assert a 200 homepage/font response, Spotify's safe unconfigured response, and denied requests for `.env.local`, docs, traversal, and unsupported methods. Add focused tests for OAuth state rejection and preserving existing local credentials when exchange fails, by exercising the real local utility with controlled upstream responses.
- [x] Run those tests; expect failure for missing preview/setup behavior.
- [x] Implement the small loopback preview server and local OAuth utility. Validate OAuth callback state and exact route, time out/close the listener, never log tokens, and write credentials only after a successful token response. Preserve other existing environment variables. Bind the OAuth callback to `http://127.0.0.1:8888/callback`; only read-only scopes.
- [x] Add Vercel configuration with `public/` as the static output and Node function routing; document environment setup, current Spotify app prerequisites, local commands, secure setup, deploy steps, and honest limitations. Do not publish the source résumé.
- [x] Run `npm test` and the browser suite; expect all tests to pass. Confirm output files and font licenses, and review the complete change with a fresh reviewer.
- [x] Fix important review findings with a failing regression test first; record deferred minor findings and any untested live account behavior.
- [x] Commit the task and leave the feature branch ready for user review, without merging, pushing, or deploying.

## Execution notes

User approved the design and explicitly requested executing-plans. Proceed through all tasks in this session; no additional execution-method choice is needed. Keep the existing IDE checkout on `feat/personal-website` rather than creating an unrequested second worktree. Record task progress, evidence, and any adjustments in this plan's execution ledger.

### Task 4: Review fixes and durable Spotify tokens (user-approved scope amendment)

**Files:** Create `lib/spotify-tokens.js`, `tests/tokens.test.js`; update endpoint, local connection setup, endpoint/setup tests, environment example, README, and Vercel function includes. Restore education months and résumé-grounded experience summaries in the page. Preserve focus when the same track is refreshed, and end the OAuth consent deadline before exchanging an accepted code.

**Interfaces:** `getAccessToken(signal: AbortSignal): Promise<string>` obtains/caches the access token in private Redis, stores replacement refresh tokens, and serializes refresh operations with a short-lived owner-specific lock. `saveRefreshToken(refreshToken: string, signal: AbortSignal): Promise<void>` initializes/replaces the private record during local authorization. `redis(command: Array<string|number>, signal: AbortSignal): Promise<unknown>` is the fixed-provider REST boundary. Configuration adds `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`; the initial refresh token remains a bootstrap fallback only. No credentials or store data reach public responses.

- [x] Add regression tests for two consecutive Spotify refreshes where the first rotates the refresh token and invalidates the old one, a cache hit that avoids refresh, a concurrent lock denial, and failed persistence that returns no token. Mock only the external HTTP boundary. Run and observe failure before implementing.
- [x] Add and run regression tests that demonstrate unchanged music polling loses keyboard focus and late OAuth consent reports timeout during a successful exchange. Observe each fail, then fix each root cause.
- [x] Implement the small Redis REST module, update callers and fixtures, and write setup guidance for a user-owned private store. Use one 12-second request budget, per-call limits, 15-second refresh lock, and conditional owner-only lock release. Fresh access tokens are stored until their returned expiry with a 30-second safety margin; refresh tokens have no artificial Redis expiry.
- [x] Restore approved content; verify all original tests remain intact, all new regressions pass, and run the full Node/browser suites. Record the review's remaining minor issue (Spotify icon/artwork styling) and live-account/deployment limitations. Do not request another independent review.
- [x] Commit the complete fixes and updated evidence, leaving the local feature branch for review.
