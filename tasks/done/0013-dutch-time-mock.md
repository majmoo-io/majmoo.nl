# 0013: Preview the Dutch time label for online-only lessons

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Event reader](../../src/components/EventDetail.astro), [reader guidelines](../../DESIGN.md)

Show Dutch times to every reader. Mock the detail-page clarification “(Nederlandse tijd)” for online-only lessons before implementing timezone support.

## Remaining

- [x] Show the label beside the main time and clarify the following dates for online-only lessons.
- [x] Offer in-person and hybrid examples without the label.
- [x] Check the preview across screen sizes, viewer timezones, and the Dutch clock change.

## Scratchpad

- GPT-6.3 Astra Fast: Reusing the visual companion and existing layout. Checked the example: a weekly 20:00 lesson in Mecca starts at 18:00 in the Netherlands on 19 and 26 March 2027, then at 19:00 on 2 and 9 April.
- GPT-6.3 Astra Fast: Added `nederlandse-tijd.html` in the companion with three preview states, one muted time label beside the main clock, a shared label for later dates, and a short explanation of the change in April. Generated example instants with Temporal and used Amsterdam for all displayed dates. Layout detector returned no findings.
- GPT-6.3 Astra Fast: Browser check caught a four-line time range: the shared reader CSS treats non-clock time elements as dates. An inline display probe reduced it to one line. Matched the existing clock class on both time elements in `online-nederlandse-tijd.html`'s mock script.
- GPT-6.3 Astra Fast: At 320px the time and label needed 249.44px in a 249px column. A 5px gap fits both. A mode switch also briefly recreated the image with zero intrinsic width. Kept the header and artwork mounted and updated only the example details.
- GPT-6.3 Astra Fast: Verified `.superpowers/brainstorm/3980-1797663550/content/online-les-tijd.html` in Chromium at 320, 390, 768 and 1440px with viewer zones Tokyo, New York, Riyadh and Amsterdam. Checked all three states, stable artwork, inline label, Dutch daylight-saving change, matching UTC calendar values and return from the agenda. Inspected phone, tablet and desktop screenshots; layout scan clean. Mock only.
