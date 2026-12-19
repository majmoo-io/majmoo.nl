# 0011: Keep the illustration steady on reload and navigation

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Agenda](../../src/components/Agenda.astro), [detail](../../src/components/EventDetail.astro), [layout](../../src/styles/global.css)

The illustration still jumps during reload and navigation. Keep the existing artwork and make its placement stable.

## Remaining

- [x] Reproduce the jump and isolate the cause in the browser.
- [x] Add a regression check and confirm that it fails for the observed reason.
- [x] Correct the cause and confirm the regression passes.
- [x] Verify desktop and mobile reloads, navigation, and the project checks.

## Scratchpad

- GPT-6.3 Astra Fast: Located the shared moonrise SVG and separate agenda and detail frames. Existing browser tests do not check the artwork.
- GPT-6.3 Astra Fast: Traced the built site on initial load, reload, archive and return from a lesson. With no motion preference the frame remained still but the image changed by 7.76 × 9.23px at 1440px and 6.01 × 1.98px at 390px. Opacity changed by 0.2. No layout shifts were reported. With reduced motion or on the detail page the values were constant. The agenda's 700ms `moonrise` CSS animation explains the changes. With 450ms of latency the cached artwork remained painted even during revalidation.
- GPT-6.3 Astra Fast: New Playwright regression failed on reload: the image measured 463.61px tall and 0.895 opacity instead of the settled 460px and 1. Removed the entrance animation and updated the scene guidance in DESIGN.md.
- GPT-6.3 Astra Fast: Focused development regression passed. All 65 unit and 58 built Playwright tests passed, with clean Astro diagnostics, build, document links and whitespace checks. Inspected the refreshed preview and tracked each frame for 800ms at 390, 820 and 1440px on initial load, reload, both period changes, lesson, return and city selection. The illustration stayed at full opacity with zero movement or resizing on each load.
