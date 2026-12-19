# 0012: Preview lessons with pending announcements

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Agenda row](../../src/components/EventRow.astro), [reader](../../src/components/EventDetail.astro), [Resonance Split](../../DESIGN.md)

Make a clickable UX mock for confirmed lessons when the title, speaker or both have yet to be announced.

## Remaining

- [x] Show the four announcement states together in the existing agenda.
- [x] Link each to its detail view and let the reader compare before and after the announcement.
- [x] Check the mock on mobile and desktop and share the preview.
- [x] Use “onderwerp” in the two pending notices and check both views.

## Scratchpad

- GPT-6.3 Astra Fast: Reviewed the agenda, detail and publishing rules. Titles are required today, speakers optional. This is a mock with fictional lessons, separate from the live publishing flow. Started a visual companion for it.
- GPT-6.3 Astra Fast: Created a companion mock in `.superpowers/brainstorm/3980-1797663550/content/` with the actual agenda CSS, Manrope, original illustration, and Lucide icons. The first three rows vary the unknown information and the fourth is complete. A preview-only switch reveals the later announcement for the same lesson.
- GPT-6.3 Astra Fast: Opened all four detail views, switched between Nu and Na bekendmaking, checked that each link stayed the same, and returned to the agenda at 320, 390, 768, 1024 and 1440px. Verified image and font loading and no horizontal overflow. Inspected desktop and mobile captures. Preview available in the visual companion; no change to application behavior.
- GPT-6.3 Astra Fast: Reopened for the requested wording change. The two notices are shared by the agenda and reader; “onderwerp” also matches the search field.
- GPT-6.3 Astra Fast: Verified both revised notices in the running mock's agenda and corresponding detail pages at 320px with no horizontal overflow.
