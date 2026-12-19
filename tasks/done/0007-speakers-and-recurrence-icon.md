# 0007: Label optional speakers and mark recurring lessons

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Event detail](../../src/components/EventDetail.astro), [agenda row](../../src/components/EventRow.astro)

Make the speaker names easy to identify and the recurrence label easy to scan.

## Remaining

- [x] Show the ordered names as Spreker or Sprekers; omit the label for zero speakers.
- [x] Add a library icon before the existing recurrence label on the agenda and detail page.
- [x] Check the three speaker counts and inspect the recurring lesson at phone and desktop widths.

## Scratchpad

- GPT-6.3 Astra Fast: Existing data and archive snapshots already support any number of speakers. Names currently share an unlabelled metadata line with the event type. Lucide is already installed. Agenda SVG selectors currently style every icon as the link arrow.
- GPT-6.3 Astra Fast: Confirmed the old preview lacked a heading and both repeat icons. Added the optional speaker section, shared Lucide Repeat2 label and Lucide navigation arrow. Isolated browser checks verified 0, 1, 2 and 3 speakers in stored order at 320px. 61 unit and 45 built-server browser tests passed. The first mobile screenshot showed a 14px label alongside 12px agenda metadata; restricted that size to detail pages.
- GPT-6.3 Astra Fast: Inspected 390px and 1440px screenshots of both surfaces. Final build and Astro check passed with zero diagnostics. Restarted the preview and verified the repeat icon and speaker heading in Chromium; agenda label now matches the 12px mobile and 14px desktop metadata, with 14px on both detail layouts.
