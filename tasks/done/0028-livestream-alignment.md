# 0028: Align livestream links after the widest attendance answer

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Attendance](../../src/components/Attendance.astro), [reader](../../src/components/EventDetail.astro), [sample lessons](../done/0027-preview-livestreams.md)

Preserve the spacing seen with three Ja answers when a different row reads Nee or Onbekend.

## Remaining

- [x] Inspect the live online and hybrid readers and measure the gap.
- [x] Let the answer column size itself to the longest visible answer. Keep the wide reader's existing column gap, the date/time alignment for later lessons and the narrow reader's stacked links.
- [x] Check the mixed cases, all Ja, long labels, and narrow layouts. Refresh the local sample servers and verify the actual pages.

## Scratchpad

- GPT-6.3 Astra Fast: On 4336 at 1366px the first link starts 18.22px after Ja but just 4.78px after Nee. The fixed 4em indent ignores the other answers. Both answers and links share the same grid cell. Need a content-sized answer column instead of a text-width guess. The initial layout scan was clean. Captures saved under `.impeccable/review/preview-0027/`.
- GPT-6.3 Astra Fast: Confirmed the live spacing assertion fails at 5px instead of 18px. Replaced the indent with a dedicated link column in the wide layout. The later-date grid shares a content-sized answer column and lets times span both middle columns.
- GPT-6.3 Astra Fast: 110 unit tests, 36 built agenda tests, production build, Astro checks and `git diff --check` passed. Six fixtures at eight widths passed including mixed answers, the stacking breakpoint, long names, focus, wrapping and later times. The reader uses its 18px column gap and the compact schedule uses its 13px gap. Layout scan clean; the broader check reported pre-existing type and colour advisories.
- GPT-6.3 Astra Fast: Refreshed both isolated sample servers. The four live online pages on 4336 now measure exactly 18px from the widest answer to the first link. The 4335 agenda loads, with no browser or network errors in the checks. Inspected phone and desktop captures in `.impeccable/review/alignment-0028/`.
