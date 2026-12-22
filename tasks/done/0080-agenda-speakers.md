# 0080: Improve speaker names in agenda rows

Created by: GPT-6.3 Astra Fast
Date: 2026-12-22
Context: [Agenda row](../../src/components/EventRow.astro), [Event reader](../../src/components/EventDetail.astro), [Design](../../DESIGN.md)

Improve the speaker section of agenda rows, using the five-speaker Dawrah Conferentie (Dag 2) at Moskee El Hijra as the reference.

## Remaining

- [x] Inspect the screenshot, current layout, speaker search, event page and accessible row name.
- [x] Check the reference event at mobile, tablet and desktop widths.
- [x] Confirm what visitors need to see while scanning the agenda.
- [x] Compare the current paragraph, one teacher per line and grouped names in a phone and desktop preview.
- [x] Rework the preview to use less space while keeping every name visible.
- [x] Confirm the presentation with the owner.
- [x] Record the short design.
- [x] Confirm the design before implementation.
- [x] Write and check the implementation plan.
- [x] Confirm execution method.
- [x] Add failing coverage and implement the shared speaker presentation.
- [x] Verify wrapping, keyboard navigation, search, cancellation state and accessibility.
- [x] Review the change and resolve any findings.

## Scratchpad

- GPT-6.3 Astra Fast: The owner supplied a screenshot of the El Hijra agenda row. Started at 88406e3. The other checkout has publishing tasks through 0079. The agenda uses a single link, with a comma-separated paragraph of isolated names in the same style as the venue. Search already matches every speaker. The detail page has a separate list. The browser test for two speakers checks the accessible name includes “Zahra, Ali” in order.
- GPT-6.3 Astra Fast: An initial selection by speaker matched the two-speaker conference. Restricted to Moskee El Hijra and verified the pictured five names at 320, 375, 390, 768, 1024, 1280 and 1920px. At 375px the 243px column makes four lines, three ending with a disconnected “Ustadh”. At 1920px the third title and name split across lines. At 768px the wider stacked layout fits two lines without splitting names. No product or production changes.
- GPT-6.3 Astra Fast: The owner said who teaches is often what convinces someone to attend, delegated the recommendation and requested a browser comparison. Kept all names visible and recommended one teacher per line, with softer Sheikh/Ustadh titles and brighter, aligned names. The local comparison lives in `.superpowers/brainstorm/14942-1797973876/content/agenda-speakers.html`. Checked all four examples against the public agenda, including links. Chromium loaded Manrope and showed no horizontal overflow across seven widths from 320 to 1366px. At 375px the five-speaker mockup measured 234px tall for A, 252px for B and 200px for the existing paragraph. Awaiting feedback on the mockups. No application changes yet.
- GPT-6.3 Astra Fast: The owner liked the list but found it too tall. Updated the local preview in `compact-speakers.html` with Compact (use the space below the arrow, separate whole names with dots) and Two columns (aligned names on wide screens, compact on phones). Added a view of all four events and measured row heights. For El Hijra, Compact was 204px against 285px for one per line on desktop, and 204px against 234px at 375px. Confirmed no horizontal overflow in Chromium at ten widths, including 320px where a long name wraps. WebKit was unavailable. The Impeccable layout scan returned no findings on the current source.
- GPT-6.3 Astra Fast: The owner chose Compact. Wrote the [short design](../../docs/superpowers/specs/2026-12-22-agenda-speakers-design.md) for the shared row. Proposed applying it to both agenda periods and retaining muted cancelled rows.
- GPT-6.3 Astra Fast: The owner approved the written design and implementation in both views. The existing linked worktree was at main 88406e3 with the installed dependencies and 191 passing unit tests. Switched to the local `ai/agenda-speakers` branch. [One task](../../docs/superpowers/plans/2026-12-22-agenda-speakers.md) covers the shared row, design rule and tests.
- GPT-6.3 Astra Fast: Owner selected native execution with a final independent review. The development server on port 4324 returned 503 before the code change. Both configured local databases returned ECONNREFUSED and the Docker socket was unavailable. Investigating the test environment.
- GPT-6.3 Astra Fast: Docker Desktop reported already running but neither socket accepted requests. Left it intact and migrated a disposable loopback PostgreSQL instance for Playwright. Against the previous row the 375px test reproduced a 36.1875px name spanning two 19.2px lines. The archive, single speaker and cancellation checks failed on the missing speaker treatment. The no-speaker check passed. A standalone Chromium check showed absolutely positioned commas add a space before the comma in the link name. Used inline commas at zero font size instead.
- GPT-6.3 Astra Fast: Implemented the flex line and muted dots. Five of six targeted tests passed initially. A nonbreaking space after each honorific changed the accessible link name. Verified native Chromium accessibility output for inline styled titles and commas, then preserved the actual space from each supplied name.
- GPT-6.3 Astra Fast: Six targeted browser checks and 191 unit tests passed after keeping the original space. Centralised the three event grid dimensions to share arrow space with the speaker line. Removed a redundant test lookup before running the full agenda suite.
- GPT-6.3 Astra Fast: Passed 47 agenda tests in development and 47 in the standalone build, 191 unit tests, Astro check (89 files, no diagnostics), build and layout scan. Used the local API to recreate the five-speaker El Hijra row in the disposable database. No overflow from 320 to 1920px across 14 widths. At 375px the 204px row used four lines; at 1440px the 203px row used two. Inspected phone, tablet, desktop, mixed Arabic and cancelled screenshots. Native Chromium accessibility output included all five names with commas; Enter opened the expected reader with the names in order. No browser errors or failed requests.
- GPT-6.3 Astra Fast: Committed the implementation as `add0713`. The standalone agenda suite passed again, as did 21 additional shell, reference and subscription checks. Independent review found no blockers. The reviewer noted that the wrapping assertions alone cannot detect a leading separator. Verified the actual screenshot pixels: one dot at 375px, three at 1440px, all between names, and none on the single-teacher cancelled row. The committed tests cover line breaks; separator placement remains a visual check. The final unit run passed all 191 tests. No merge, push or deployment.
- GPT-6.3 Astra Fast: Stopped the temporary PostgreSQL instance and comparison server. The existing Astro server on port 4324 still returned 503 with its local database unavailable. Left its configuration and the publishing checkout unchanged.
