# Paco reference restyle

User direction: use reference 2, Paco Coursey's current website, as the exact visual model except for the requested fonts. This replaces the previous blended design.

Inspected the live HTML and its three linked stylesheets on 2026-12-20. Recreated the relevant layout in the existing HTML/CSS rather than importing the site's Next.js runtime or its component library. The browser-control host was unavailable, so source measurements and local rendered screenshots were used; no claim of automated pixel equality with the remote page is made.

## Scope

- Updated `public/index.html`, `public/styles.css`, and the monochrome favicon.
- Kept Ziheng's identity, résumé facts, project/contact URLs, hobbies, and automatic Spotify widget.
- Matched the narrow text column, desktop/mobile top margins, compact three-column lists, horizontally scrolling mobile layout, grayscale themes, link treatment, entrance animation, top scroll blur, Now/Connect structure, and footer.
- Preserved Familjen Grotesk as the sans-serif face and Instrument Serif as italic emphasis, matching the reference's font roles. Removed the unused normal-serif preload.
- Condensed work history to organization/role/dates as required by the reference's short entries.
- Spotify API, token storage, polling, validation, and focus-preservation JavaScript were unchanged.
- The rewritten CSS also resolves the earlier Spotify presentation minor: 21px mark and uncropped artwork with rounded corners.

## Skills

Read `find-skills` and checked the official Vercel Labs listing. The relevant Web Interface Guidelines skill was already installed, so no global install or additional dependency was necessary. Applied its bundled accessibility, keyboard, focus, motion, font-loading, overflow, and theming guidance.

Read the taste skill; the user's exact-reference instruction overrides its random layout/palette dealers, stock assets, full-screen sections, and company-page scaffolding. Used visual inspection and responsive checks without introducing a second design system.

## Checks

- Existing 26 Node tests passed; final browser suite: 13 passed, 0 failed.
- Browser checks retain all original Spotify/keyboard/content assertions. Updated the selected-work heading assertion to the new Projects label, and the serif-loading assertion to the italic face actually used in the reference layout.
- Added keyboard horizontal-scrolling and system-dark-mode checks. The scroller check failed before implementation, then passed.
- Inspected desktop, mobile, and dark screenshots. Shortened experience entries after the first inspection to reduce offscreen-column whitespace.
- Vercel Web Interface Guidelines review: `public/index.html` and `public/styles.css` pass applicable checks; user-requested personal voice and exact reference take precedence over generic copy recommendations.

Live Spotify/Redis authorization and deployment remain pending as documented in README. Remote pixel equality, physical mobile devices, and Safari/Firefox were not checked.
