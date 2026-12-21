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
- [x] Commit the approved design separately from unrelated work.
- [x] Add failing Playwright coverage for navigation, destinations, layout and keyboard order.
- [x] Implement the agreed links, keeping organiser links and calendar controls distinct.
- [x] Verify destinations, responsiveness, keyboard navigation, touch targets and appearance with fewer than four active accounts.
- [x] Check the build, unit and browser tests and review the scoped implementation diff.
- [x] Complete the independent branch review and address any material findings.

## Scratchpad

- GPT-6.3 Astra Fast: Created task to explore a way to display Majmoo.nl's own social accounts.
- GPT-6.3 Astra Fast: Reviewed the approved Resonance Split screens, current controls and event pages. Desktop has a sticky left cover; at 900px and below it becomes a shallow banner. The event header already contains a back link and each organiser has separate links. X artwork exists, but I found no confirmed Majmoo.nl account URLs.
- GPT-6.3 Astra Fast: The user confirmed WhatsApp is a channel to follow and requested browser mockups for desktop and mobile. Compare three placements in an isolated visual companion using the current public agenda.
- GPT-6.3 Astra Fast: Compared direct icons beside the logo (A), a labelled row below the artwork (B) and a “Volg ons” menu (C) in `.superpowers/brainstorm/33079-1797847322/content/social-placements.html`. Reviewed Chromium screenshots at 1280 × 840 and 390 × 840 with nine public listings. All four icons fit at both sizes. On mobile A and C kept the first row at 422px; B moved it down 42px. Verified that C opened and closed. Recommended A. All destinations are inert previews pending real URLs.
- GPT-6.3 Astra Fast: The user chose B with the label “Volg ons” and confirmed there is no Instagram account. Updated the local preview in `volg-ons.html` to show only X, TikTok and the WhatsApp channel below the art. Let the cover scroll on short desktop screens so the links stay reachable.
- GPT-6.3 Astra Fast: Checked the revised preview in Chromium at nine sizes from 320 × 568 to 1440 × 900, including 1280 × 600. All three 44px targets were reachable without horizontal overflow. Verified keyboard order and simulated activation, and inspected the side-by-side screenshot. Proposed using the shared agenda cover on `/` and `/afgelopen` and leaving event pages unchanged. Awaiting design approval and account URLs. No application changes yet.
- GPT-6.3 Astra Fast: The user supplied the X, Instagram and WhatsApp URLs in response to the preview and asked to replace TikTok with Instagram. Updated the design with those exact destinations. The plan includes the existing keyboard test, which expects Abonneren immediately after the wordmark, and coverage for short screens and both periods without scripts. Docker reports the local PostgreSQL and Silo services running.
- GPT-6.3 Astra Fast: User approved inline implementation and a separate worktree. Created `ai/majmoo-social-links` from `cd93122`, installed the locked dependencies and moved this task, design and plan into that checkout. Kept the analytics edits in the original checkout untouched.
- GPT-6.3 Astra Fast: Committed the design and plan in `5e7889f` after resolving all six relative links. The 133 baseline unit tests passed. Confirmed the local `majmoo_test` database has 14 migrations. Both agenda views returned 200 in Playwright and lacked the follow landmark.
- GPT-6.3 Astra Fast: The focused browser run failed as expected on the missing Volg ons navigation and X link. All three supplied URLs returned HTTP 200. Instagram and WhatsApp identified Majmoo NL in their page titles. X returned a generic title without confirming the account. Added the preview's three SVG paths locally for use in the component.
- GPT-6.3 Astra Fast: With the component in place the keyboard order passed, but the no-script test reported 99.47% visibility. At 1280 × 600, Chromium scrolled by 36px with both Tab and `scrollIntoViewIfNeeded()`, leaving the bottom at 600.234px and clipping the focus outline. A no-script style injection stalled and was stopped. Applying 8px scroll margin directly in the browser left 7.766px for the outline. Changed the regression to use Tab and verify clearance.
- GPT-6.3 Astra Fast: The Tab regression failed before adding `scroll-margin-block: 8px` and all three focused tests passed afterwards. The SVG paths match the preview originals. Astro check reported no diagnostics, the build succeeded and 133 unit tests passed. A standalone Chromium check at 13 sizes from 320 to 1920px found no horizontal overflow, clipped targets, external page-load requests, console errors or network failures. Each link had mint keyboard focus and the detail page omitted the row.
- GPT-6.3 Astra Fast: 100 of 101 standalone browser tests passed. `a series matches only the next language and each archive date uses its own list` timed out after showing the expected event page. The shared test DB had 3,676 records; its two direct archive calls alone took 12.05s and 11.78s and returned the right dates. Rerun on a fresh isolated Compose project with the original 30s limit, leaving the shared data alone.
- GPT-6.3 Astra Fast: Started isolated PostgreSQL and Silo services on loopback ports 55458 and 59058 and migrated `majmoo_test`. All 101 browser tests passed in 11.2s against the production build with the usual timeout. Reviewed the code diff and the 390px and 1440px screenshots, including the focus outline on WhatsApp.
- GPT-6.3 Astra Fast: Committed the implementation as `a8c88a3`. A second full run passed all 101 browser tests in 12.8s. The independent review of `cd93122..a8c88a3` found no critical or important issues. The reviewer noted that the no-script test checks the links without explicitly asserting the empty message.
- GPT-6.3 Astra Fast: An ad hoc tap check first missed the outgoing request because Playwright's `https://**` route did not match a URL with a path. Reproduced that on a standalone link, then intercepted all requests and forwarded only local ones. All three taps at 390px and clicks at 1440px went to the exact destinations without JavaScript. Hover turned each icon mint.
- GPT-6.3 Astra Fast: Separately confirmed zero results, the visible Dutch empty message and three correct links without scripts on both periods using the committed query and a unique query. The extra assertion remains optional test polish. All 133 unit tests passed again and Astro reported no diagnostics. Removed only the disposable Compose services and volumes. No merge, push or deployment.
