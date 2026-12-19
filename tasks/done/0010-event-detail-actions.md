# 0010: Group the practical details and add calendar, map and organiser links

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Detail page](../../src/components/EventDetail.astro), [organisation records](../../src/server/references.ts), [reader guidelines](../../DESIGN.md)

Help visitors find the time and place, save a lesson, open directions, read the description and find the right organiser's social accounts.

## Remaining

- [x] Check existing detail-page hierarchy, address data, dated lessons and organisation links.
- [x] Confirm the calendar scope.
- [x] Confirm the interaction approach in the [design](../../docs/superpowers/specs/2026-12-19-event-detail-actions-design.md).
- [x] Confirm the [plan](../../docs/superpowers/plans/2026-12-19-event-detail-actions.md).
- [x] Group time and location after the speaker, followed by a labelled description when supplied.
- [x] Support social links in organisation publishing and show them per organiser.
- [x] Make usable event addresses open maps.
- [x] Offer calendar actions by the displayed dates.
- [x] Verify keyboard, mobile and desktop layouts, publishing, addresses and calendar output for actual occurrences.
- [x] Return a field error on malformed HTTPS links.
- [x] Bind both calendar choices to the selected occurrence even after a replacement.
- [x] Support browsers without native popovers and verify the provider menu bounds.
- [x] Verify review fixes and close the task.

## Scratchpad

- GPT-6.3 Astra Fast: The existing reader has unlabelled date/location facts, description after attendance and no actions in the example article. Each organiser has a name/description snapshot but no social fields. A series shows the next lesson and up to three later confirmed dates. Those dates already resolve breaks, moves and changed locations, which a simple repeating calendar entry would miss.
- GPT-6.3 Astra Fast: User selected saving a single occurrence per action. Drafted compact app choices, Dutch heading order and optional social links with organiser snapshot semantics.
- GPT-6.3 Astra Fast: User approved the design. Planned three increments: organiser links, one-date export, then reader layout and actions.
- GPT-6.3 Astra Fast: Plan approved for inline work with a final independent review. Baseline 62 unit tests passed. Review snapshots use `$TMPDIR/opencode/majmoo-actions.yzBO2r/run` outside this non-Git project.
- GPT-6.3 Astra Fast: The new social tests failed as expected (422 for valid links and missing migration column). Added HTTPS validation, storage and per-organiser snapshots including series history, plus labelled links.
- GPT-6.3 Astra Fast: Reviewed 0007 (two JSONB columns with empty-list defaults), migrated the test database and verified 23 browser/API tests including existing records, shared links and frozen socials. Added tests for single-date calendar files and Google Calendar.
- GPT-6.3 Astra Fast: Both calendar endpoint checks returned 404/HTML. After introducing the missing module signatures all three format tests failed on absent data. Added a dated endpoint, shared location formatting, UTC conversion via Amsterdam bounds and UTF-8 iCalendar folding. A moved occurrence keeps its original date in its UID.
- GPT-6.3 Astra Fast: 3 calendar units, both endpoint checks and Astro diagnostics passed. Added visitor checks for the actual keyboard sequence, address encoding, moved lesson and absent controls.
- GPT-6.3 Astra Fast: Both no-JS checks failed on missing headings. Applied 0007 to development. Added ruled sections, native popover buttons, Apple/Google map choices, a compact later-date action and social examples in the isolated preview.
- GPT-6.3 Astra Fast: Five focused checks including keyboard/no-JS, 65 unit tests and Astro diagnostics passed. Confirmed eight migrations with zero development listings. The detector noted one new off-palette shadow, now based on the background token. Remaining global palette/type advisories predate this change.
- GPT-6.3 Astra Fast: Checked open controls at nine widths and inspected the full reader, exceptional dates and maps. Reproduced a 3px right gutter when the main calendar panel flipped on 320px and a 9px offset for the pin next to a 44px address without a venue name. Verified centring the panel in the available width below 360px and aligning the pin to the lone button resolves both measurements.
- GPT-6.3 Astra Fast: 65 unit tests, 54 dev and 54 built Playwright tests passed. Astro check, build, component scan and diff clean. All five controls retained 44px touch targets and open choices kept at least 19px gutters without JavaScript at 320, 360, 375, 390, 430, 480, 768, 820, 1024 and 1440px. Verified 0px pin offset and inspected the final screenshots. Downloaded the 2 January lesson from the second organiser and checked the 09:00 UTC start, Utrecht address and canonical URL. Independent review requested on e4203af..61b802a.
- GPT-6.3 Astra Fast: Review found three important issues and a related test gap. Reproduced Zod calling the URL refinement on malformed input and a moved replacement inheriting another occurrence's actual date. The overlay positioning also lacks a feature check.
- GPT-6.3 Astra Fast: Both malformed URL requests previously returned 500. Non-throwing URL.parse now returns the expected 422 with socials.0.url. Both reference cases passed. Added a stale action test that changes the lesson identity while retaining January 8.
- GPT-6.3 Astra Fast: Stale file returned 200 for a replacement and Google bypassed the site. Both actions now re-resolve by actual date and original date before a no-store file or Google redirect. All five focused calendar and keyboard tests passed. Added native and fallback menu checks for readable, in-bounds actions.
- GPT-6.3 Astra Fast: The no-popover simulation initially left five inert controls. Native-only positioning now applies to open panels; fallback shows labelled in-flow links. All three detail-action tests passed, including menu bounding rectangles. Kept anchor layout overrides at equal specificity. A separate injected-style probe timed out with JS disabled; verify the final built CSS directly.
- GPT-6.3 Astra Fast: Full dev suite found a transient measurement (830px bottom immediately after resizing to an 800px viewport). Compared positions on resize and after paint: the anchor host had scrolled but the top layer still had the previous offset until the next render. Wait for 100% viewport intersection before checking the final bounding rectangle.
- GPT-6.3 Astra Fast: Final review resolved. The resized keyboard flow passed three consecutive runs, then all 65 unit tests and 57 Playwright tests passed on both development and built servers. Clean Astro check, build, changed-component UX scan and diff. Rechecked actual menus at 320, 390, 768 and 1440px with JS off. Google redirect and downloaded ICS from the second organiser agree on the 2 January 2027 lesson, 09:00 UTC, Utrecht. Older browser behavior verified with a simulated no-popover engine. External review snapshot 591de19.
