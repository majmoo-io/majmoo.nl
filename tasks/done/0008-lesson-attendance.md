# 0008: Show who can attend a lesson

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Design](../../docs/superpowers/specs/2026-12-18-lesson-attendance-design.md), [plan](../../docs/superpowers/plans/2026-12-18-lesson-attendance.md)

Visitors need separate yes, no or unknown answers for women attending in person, men attending in person and online attendance.

## Remaining

- [x] Check what the event and dated archive pages can already display.
- [x] Confirm the presentation of lessons without any attendance information.
- [x] Add independent attendance fields to publishing.
- [x] Show the answers in Dutch on lesson details.
- [x] Verify missing and mixed values, changes to recurring lessons and dated archives.
- [x] Resolve the final review and close the task.

## Scratchpad

- GPT-6.3 Astra Fast: No attendance field exists. The location alone cannot establish availability. Proposed a Deelname section under the location, defaulting each missing answer to Onbekend, with series defaults and date exceptions.
- GPT-6.3 Astra Fast: User confirmed the visible section, with a dim question mark for unknown. Checked the current mobile reader, design tokens, Lucide icons and publishing flow. The existing nullable correction pattern supports separate yes, no and unknown answers. Documented both steps of the plan. Baseline: 61 unit tests passed, both Compose services healthy.
- GPT-6.3 Astra Fast: User chose inline implementation with one final review. Before implementation one recurrence test failed on unknown fields and five migration/API checks failed on omitted values or a rejected create. Added nullable booleans for womenInPerson, menInPerson and online, including exception overrides, frozen occurrences and private lookup.
- GPT-6.3 Astra Fast: Generated and inspected migration 0006 (three nullable columns). Applied to test: all 848 existing listings, including 36 series, had zero inferred answers. Updated README. Verified 18 recurrence tests and 20 migration/publishing tests passed, TypeScript clean. External checkpoint 7b1d3ba.
- GPT-6.3 Astra Fast: Three agenda checks failed on missing Deelname as expected. Implemented the named section and reusable definition list for actual lesson details and later differences. Updated product and design notes and the isolated preview fixture to show mixed answers and an online exception.
- GPT-6.3 Astra Fast: 62 unit tests, 47 development and 47 built E2E checks passed. Clean Astro check, build, diff and Impeccable detector. Development migrated with zero events. Compared both organiser links and checked mixed and unknown answers without JS at 320, 390, 768, 820, 1024 and 1440px. All fit on a single line per option. Observed contrast against the dark background: 15.21:1 for Ja, 9.32:1 for Nee, 7.78:1 for Onbekend. Visually inspected 320px, 390px and desktop screenshots. Independent review requested for external snapshots 83b86f0..59912d3.
- GPT-6.3 Astra Fast: Independent review raised one important issue: corrections to started one-offs bypass the series history path. Added a regression test for changes, clearing, a simultaneous date move and an unrelated correction with unchanged answers.
- GPT-6.3 Astra Fast: Reproduced 200 instead of 422 on an archived lesson. Compare the three merged answers to the locked row at its stored start time before any writes. Changes now fail atomically while unchanged answers and unrelated edits remain accepted. Documented the rule. Verified the regression, 62/62 unit tests, 48/48 development and 48/48 built E2E, clean Astro check and build. Confirmed both mixed and all-unknown examples in the refreshed isolated preview at 320px. Final external snapshot 57ba7ad; no outstanding findings.
