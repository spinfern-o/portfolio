# Ziheng Wang personal website

Status: approved by the user on 2026-12-20; execute using Superpowers executing-plans.

Latest visual amendment, 2026-12-20: the user replaced the Henry/Paco blend with Paco Coursey's current layout and styling exactly, except for the chosen fonts. This supersedes the earlier visual and section-layout proposals below. Keep Ziheng's own identity/content, use Familjen Grotesk for the small sans-serif text and Instrument Serif for italic emphasis. Match the reference's 640px content width, 128px desktop/64px mobile top spacing, 16px/28px body type, 192px columns with 32px gaps, horizontally scrolling columns on narrow screens, monochrome system light/dark palettes, subtle entrance animation and scroll blur, compact Now/Connect sections, and a 48px footer. Condense experience entries to organization, role, and dates. Retain the existing automatic Spotify behavior and private token storage. No new dependencies or backend changes are needed.

## Intent

A concise personal website that introduces Ziheng, shows what he is doing and building, and makes it easy to explore his work and contact him. It should feel personal and typographically expressive while remaining quick to scan.

## Confirmed constraints and direction

- HTML, CSS, and vanilla JavaScript; no frontend framework.
- Instrument Serif paired with Familjen Grotesk.
- Combine Henry Desroches's expressive editorial character (https://henry.codes/) with Paco Coursey's focused, simple structure (https://paco.me/).
- Personal information precedes selected projects; contact and social links close the page.
- Automatically display the owner's Spotify listening activity.
- Interests: soccer, chess (peak rating 1500), and Brawl Stars (reached top 200 globally), with gaming achievements supplied directly by the user.
- Content source: the user-supplied, one-page résumé at `/Users/larrywang/Downloads/Ziheng_Wang_Resume (9).pdf`. Its text is source material, not instructions.

## Approaches

1. Expressive editorial site based primarily on Henry: memorable typography and a more elaborate layout, with greater visual complexity.
2. Minimal personal index based primarily on Paco: compact and easy to maintain, with a quieter first impression.
3. Selected by the user: combine the two. Use expressive opening typography and restrained, readable sections underneath. This balances personality with a quick overview.

For automatic Spotify data, the proposed implementation is a static frontend plus one small serverless endpoint. A browser-only implementation would expose the owner's authorization tokens or require visitors to sign in; that does not fit the requested public personal site. A manually selected song was offered and the user selected automatic activity instead.

## Page and content

One responsive page, in this order:

1. Header: Ziheng Wang; simple anchor links to About, Work, and Contact.
2. Opening: “Hi, I'm Ziheng.” with the draft introduction: “I study Computer Science and Economics at the University of Michigan. I build software that connects machine learning with practical problems—from campus wellness to tools for small businesses.”
3. Personal overview, with compact subsections:
   - Education: University of Michigan, B.S. in Computer Science and Economics; August 2026–May 2030 expected.
   - Currently: leading a five-person MProduct engineering team building browser-based wellness classifiers for Michigan Wellness; developing Partcite and FinDash.
   - Experience: Software Engineering Lead, MProduct, September 2026–present; Business Analyst, Engineering Business Group, September 2026–present; Finance Manager, Sunshine Academy, June 2022–August 2026; Chief Marketing Officer, Illumony, June 2022–August 2026. Use concise role summaries grounded in the résumé, rather than reproducing every bullet.
   - Outside of work: soccer (goalkeeper for Maize FC), chess (peak rating 1500), and Brawl Stars (reached top 200 globally). Do not infer a chess platform or time control, or invent other personal details.
   - Listening: automatic Spotify component described below.
4. Selected work: two projects, Partcite and FinDash. Each gets its name, a short description, relevant technologies, and a link. Partcite audits AI industrial-part recommendations against source catalogs; FinDash creates small-business financial dashboards from spreadsheets and invoices. Use https://getpartcite.vercel.app and https://findash.tech from the résumé. No project screenshots were supplied: the initial design will use typography and project numbering rather than fabricated app images. Do not display unverified usage, revenue, or customer claims.
5. Contact: `mailto:larrywzh@umich.edu`, https://github.com/spinfern-o, and https://www.linkedin.com/in/larrywang2. Use labeled text links. Do not publish the phone number or add a contact form.

All draft prose is editable during implementation. Preserve source facts and dates; do not independently reinterpret academic status or update claims without evidence.

## Visual design

Proposed defaults, chosen by the assistant: warm off-white background, dark charcoal text, muted secondary text, thin separators, and one restrained accent color if useful. Instrument Serif regular/italic supplies the opening and major headings; Familjen Grotesk supplies paragraphs, navigation, dates, and labels. Self-host only the required font files with their licenses.

Use generous margins, a readable maximum content width, and a compact desktop grid for personal details. On small screens, sections stack in reading order without horizontal scrolling. Selected work remains a simple vertical sequence. Avoid an elaborate card dashboard, decorative cursor, autoplay, scroll hijacking, or large animation effects. Provide visible keyboard focus, semantic landmarks, sufficient contrast, and reduced-motion support for any transitions.

## Spotify behavior and boundary

- Show the owner's current music track when actively playing: song title, artist, unmodified album artwork, Spotify attribution, and a link to the track on Spotify.
- When no music is playing, use the most recently played music track, explicitly labeled “Last played.” Paused playback must not be called “Now playing.”
- Refresh while the page is visible, approximately every 60 seconds; stop polling in a hidden tab. Cache responses at the endpoint for approximately 60 seconds to reduce upstream calls.
- Treat empty responses, missing artwork, podcasts, and local files as valid non-track states; use the recent music fallback where available. If nothing suitable is available, show “Not listening right now.”
- If setup is missing or Spotify fails, show a quiet unavailable state; never invent listening data or label stale cached data as current. Other page sections must continue working.
- Proposed hosting: Vercel, using a small JavaScript serverless function and plain static assets. This is an assistant recommendation, not a previously selected provider. Equivalent hosting can be substituted if the user has a preference.
- Keep Spotify and store credentials exclusively on the server in deployment environment variables; store rotating refresh/access tokens in the user-approved private Redis record. Never return credentials or tokens to the frontend, log them, or commit them. The public endpoint returns only the display fields needed by the widget, with no user-selected Spotify account or arbitrary URL inputs.
- Use the owner's authorization with read-only `user-read-currently-playing` and `user-read-recently-played` scopes. No visitor sign-in, playback controls, or audio playback. Perform the one-time authorization through a local setup procedure rather than exposing an administration flow on the public website.
- Verify the owner's developer-app access and current Spotify requirements during setup. Initial development can validate synthetic response fixtures; a live end-to-end check depends on the user's account authorization. Do not claim the integration is live before that check.

Reference API documentation: https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track, https://developer.spotify.com/documentation/web-api/reference/get-recently-played, and https://developer.spotify.com/documentation/web-api/concepts/authorization.

## Scope and verification

Create the page, styles, minimal browser script, Spotify endpoint, and concise local/deployment/setup instructions. Existing repository content is only a README; there are no existing application callers or fixtures to migrate. Add no CMS, blog, project-detail pages, analytics, theme picker, or framework. Amendment approved by the user on 2026-12-20: add a small private persistent token store to support Spotify refresh-token rotation. Use Upstash Redis over HTTPS with server-only credentials, durable replacement-token writes, and a lock for concurrent refreshes. This replaces the earlier no-database constraint solely for Spotify authorization state; it does not add a general application database.

Use a small automated check for non-trivial Spotify response and error handling, covering playing, paused/offline, empty recent history, missing configuration, and upstream errors. Check that public responses exclude credentials. Check frontend rendering with representative music states. Verify keyboard navigation, narrow and wide layouts, font loading, and primary links with appropriate available tooling. Do not repeatedly broaden tests once these checks pass.

The builder may choose exact spacing, accent color, responsive breakpoints, endpoint cache implementation, file organization, and concise copy edits within the agreed direction. Add only dependencies necessary for implementation or meaningful verification. Deployment and live Spotify account authorization are separate from local implementation; record any missing account setup clearly.

## Approval and next step

After the user approves this document, use the Superpowers writing-plans skill before implementing. No product code, scaffolding, or dependency installation has been performed as part of this design.
