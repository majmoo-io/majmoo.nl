# 0002: Generate event link previews from the Social design

Created by: GPT-6.3 Astra Fast
Date: 2026-12-17
Context: [Resonance Split decision](../../decisions/accepted/0003-resonance-split.md), [visual archive](../../docs/design/resonance-split/README.md), [agenda design](../../docs/superpowers/specs/2026-12-17-majmoo-agenda-design.md)

When an event link is shared, show a Majmoo.nl cover based on the published event details and the archived 4:5 Social design. Use the complete **Majmoo.nl** wordmark. The landscape mockup is a starting point.

## Remaining

- [x] Check the production metadata, page templates, design decision and existing event projection.
- [x] Confirm the landscape composition against the [portrait original](../../docs/design/resonance-split/social.png) and [1200 × 630 example](../../docs/design/resonance-split/og-example.png).
- [x] Record the agreed scope and rendering approach, then plan the implementation and regression checks.
- [x] Give the agenda and archive matching covers and page-specific metadata.
- [x] Render a crawler-readable image for each published event. Use its saved title, kind, local date, available speaker names, time and city. Handle long or missing fields, including date-only events.
- [x] Include the absolute image URL, dimensions and descriptive alt text in the event page's server-rendered Open Graph metadata and large-image card tags.
- [ ] Review the branch and verify both production containers before rollout.
- [ ] Verify sharing from a public URL, image refresh on corrections and withdrawal behaviour. Keep the original organiser flyer intact.

## Scratchpad

- GPT-6.3 Astra Fast: Created this follow-up at the user's request to retain the Social reference for future `og:image` generation. No renderer or hosting choice has been made.
- GPT-6.3 Astra Fast: Resumed on 2026-12-20 for dynamic previews when pasting links. With JavaScript disabled, the live agenda, archive and Een gezellige avond return 200 and a canonical link, with no description, Open Graph or Twitter tags. The shared Site layout handles all three pages. The public event projection already resolves publication, co-organiser URLs, the next or archived occurrence, Dutch times and a status message for a series without a confirmed date. Compared the archived Social and landscape examples.
- GPT-6.3 Astra Fast: The user selected full previews with the saved landscape design, matching agenda and archive covers and versioned images. Recorded the [design](../../docs/superpowers/specs/2026-12-20-link-previews-design.md) and [plan](../../docs/superpowers/plans/2026-12-20-link-previews.md). The linked worktree on `ai/link-previews` starts at `ab440f5` with 110 passing unit tests. Docker Desktop is unavailable locally.
- GPT-6.3 Astra Fast: The initial tests found the missing preview module. Added a public preview model and JPEG renderer using the original SVGs and packaged Manrope and Noto Sans Arabic. The first Amsterdam render split the second speaker's name; reproduced it in a wrapping test and balanced two-line text, favouring breaks between speakers. Inspected eight covers at 400 px with system fonts disabled. All 116 unit tests pass, Astro check is clean and npm audit found no vulnerabilities. A temporary PostgreSQL 18 instance outside the worktree ran the existing Dutch site identity test successfully.
- GPT-6.3 Astra Fast: Reproduced the missing tags in Chromium. Added the shared head, preview endpoint and a JPEG check for both container architectures. All 90 Playwright tests passed on the standalone build with temporary PostgreSQL 18 and S3rver on loopback, including the original flyers. Checked corrections, withdrawal, co-organisers, moved lessons, pauses and archive dates with scripts disabled.
