# 0058: Display Majmoo.nl social links

Created by: GPT-6.3 Astra Fast
Date: 2026-12-21
Context: [Design system](../../DESIGN.md), [Agenda](../../src/components/Agenda.astro), [Event reader](../../src/components/EventDetail.astro)

Help visitors find Majmoo.nl's own X, Instagram and WhatsApp channel links under the agenda artwork.

## Remaining

- [x] Confirm the visitor action and type of WhatsApp destination.
- [x] Compare desktop and mobile placements in a local browser preview.
- [x] Choose a placement, label and initial channels.
- [x] Review the three-link preview on desktop and mobile, including short and narrow screens.
- [x] Write the [short design](../../docs/superpowers/specs/2026-12-21-majmoo-social-links-design.md).
- [x] Get approval of the preview and proposed page scope before implementation.
- [x] Confirm the Majmoo.nl URLs for the active channels.
- [x] Write the [implementation plan](../../docs/superpowers/plans/2026-12-21-majmoo-social-links.md) and check it against the design.
- [ ] Commit the approved design separately from unrelated work.
- [ ] Add failing Playwright coverage for navigation, destinations, layout and keyboard order.
- [ ] Implement the agreed links, keeping organiser links and calendar controls distinct.
- [ ] Verify destinations, responsiveness, keyboard navigation, touch targets and appearance with fewer than four active accounts.
- [ ] Check the build, unit and browser tests and review the final diff.

## Scratchpad

- GPT-6.3 Astra Fast: Created task to explore a way to display Majmoo.nl's own social accounts.
- GPT-6.3 Astra Fast: Reviewed the approved Resonance Split screens, current controls and event pages. Desktop has a sticky left cover; at 900px and below it becomes a shallow banner. The event header already contains a back link and each organiser has separate links. X artwork exists, but I found no confirmed Majmoo.nl account URLs.
- GPT-6.3 Astra Fast: The user confirmed WhatsApp is a channel to follow and requested browser mockups for desktop and mobile. Compare three placements in an isolated visual companion using the current public agenda.
- GPT-6.3 Astra Fast: Compared direct icons beside the logo (A), a labelled row below the artwork (B) and a “Volg ons” menu (C) in `.superpowers/brainstorm/33079-1797847322/content/social-placements.html`. Reviewed Chromium screenshots at 1280 × 840 and 390 × 840 with nine public listings. All four icons fit at both sizes. On mobile A and C kept the first row at 422px; B moved it down 42px. Verified that C opened and closed. Recommended A. All destinations are inert previews pending real URLs.
- GPT-6.3 Astra Fast: The user chose B with the label “Volg ons” and confirmed there is no Instagram account. Updated the local preview in `volg-ons.html` to show only X, TikTok and the WhatsApp channel below the art. Let the cover scroll on short desktop screens so the links stay reachable.
- GPT-6.3 Astra Fast: Checked the revised preview in Chromium at nine sizes from 320 × 568 to 1440 × 900, including 1280 × 600. All three 44px targets were reachable without horizontal overflow. Verified keyboard order and simulated activation, and inspected the side-by-side screenshot. Proposed using the shared agenda cover on `/` and `/afgelopen` and leaving event pages unchanged. Awaiting design approval and account URLs. No application changes yet.
- GPT-6.3 Astra Fast: The user supplied the X, Instagram and WhatsApp URLs in response to the preview and asked to replace TikTok with Instagram. Updated the design with those exact destinations. The plan includes the existing keyboard test, which expects Abonneren immediately after the wordmark, and coverage for short screens and both periods without scripts. Docker reports the local PostgreSQL and Silo services running.
- GPT-6.3 Astra Fast: User approved inline implementation and a separate worktree. Created `ai/majmoo-social-links` from `cd93122`, installed the locked dependencies and moved this task, design and plan into that checkout. Kept the analytics edits in the original checkout untouched.
