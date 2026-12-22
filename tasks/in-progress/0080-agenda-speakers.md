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
- [ ] Confirm execution method.
- [ ] Add failing coverage and implement the shared speaker presentation.
- [ ] Verify wrapping, keyboard navigation, search, cancellation state and accessibility.
- [ ] Review the change and resolve any findings.

## Scratchpad

- GPT-6.3 Astra Fast: The owner supplied a screenshot of the El Hijra agenda row. Started at 88406e3. The other checkout has publishing tasks through 0079. The agenda uses a single link, with a comma-separated paragraph of isolated names in the same style as the venue. Search already matches every speaker. The detail page has a separate list. The browser test for two speakers checks the accessible name includes “Zahra, Ali” in order.
- GPT-6.3 Astra Fast: An initial selection by speaker matched the two-speaker conference. Restricted to Moskee El Hijra and verified the pictured five names at 320, 375, 390, 768, 1024, 1280 and 1920px. At 375px the 243px column makes four lines, three ending with a disconnected “Ustadh”. At 1920px the third title and name split across lines. At 768px the wider stacked layout fits two lines without splitting names. No product or production changes.
- GPT-6.3 Astra Fast: The owner said who teaches is often what convinces someone to attend, delegated the recommendation and requested a browser comparison. Kept all names visible and recommended one teacher per line, with softer Sheikh/Ustadh titles and brighter, aligned names. The local comparison lives in `.superpowers/brainstorm/14942-1797973876/content/agenda-speakers.html`. Checked all four examples against the public agenda, including links. Chromium loaded Manrope and showed no horizontal overflow across seven widths from 320 to 1366px. At 375px the five-speaker mockup measured 234px tall for A, 252px for B and 200px for the existing paragraph. Awaiting feedback on the mockups. No application changes yet.
- GPT-6.3 Astra Fast: The owner liked the list but found it too tall. Updated the local preview in `compact-speakers.html` with Compact (use the space below the arrow, separate whole names with dots) and Two columns (aligned names on wide screens, compact on phones). Added a view of all four events and measured row heights. For El Hijra, Compact was 204px against 285px for one per line on desktop, and 204px against 234px at 375px. Confirmed no horizontal overflow in Chromium at ten widths, including 320px where a long name wraps. WebKit was unavailable. The Impeccable layout scan returned no findings on the current source.
- GPT-6.3 Astra Fast: The owner chose Compact. Wrote the [short design](../../docs/superpowers/specs/2026-12-22-agenda-speakers-design.md) for the shared row. Proposed applying it to both agenda periods and retaining muted cancelled rows.
- GPT-6.3 Astra Fast: The owner approved the written design and implementation in both views. The existing linked worktree was at main 88406e3 with the installed dependencies and 191 passing unit tests. Switched to the local `ai/agenda-speakers` branch. [One task](../../docs/superpowers/plans/2026-12-22-agenda-speakers.md) covers the shared row, design rule and tests.
