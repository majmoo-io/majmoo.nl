# 0014: Publish international lessons and show Dutch times

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Approved mock](0013-dutch-time-mock.md), [decision](../../decisions/accepted/0007-dutch-time-for-readers.md), [plan](../../docs/superpowers/plans/2026-12-19-international-lesson-times.md)

Carry the approved online-only detail design through publication, calendar scheduling and reader views.

## Remaining

- [x] Record the accepted design, implementation plan and execution choice.
- [x] Resolve schedules and recurring lessons in their source timezone.
- [x] Persist and return the timezone through the publishing API with an Amsterdam default.
- [x] Render Dutch dates, online-only labels, upcoming changes and calendar links from resolved instants.
- [x] Protect previously missed and moved occurrences across successive edits.
- [x] Handle weekday shifts beyond the preview, ambiguous fall clocks and unsupported projected years.
- [x] Verify the actual reader, API, migration, archive and calendars; review and close.

## Scratchpad

- GPT-6.3 Astra Fast: User chose Dutch time for every visitor and approved the online-only mock. Confirmed the source clock and recurrence cutoff currently assume Amsterdam. Public paths and calendar downloads depend on identity dates, which need to stay separate from the Dutch display date.
- GPT-6.3 Astra Fast: Baseline 65/65 Vitest. No project Git repository. Prepared disposable external review metadata in `majmoo-zones.EKt3uS`, following the previous task's convention. Planned separate Dutch presentation fields to keep source identities unambiguous when two lessons land on one Dutch date.
- GPT-6.3 Astra Fast: User approved inline implementation with one independent review. Preflight found compatible schedule, storage and reader contracts. External baseline `44bd739`.
- GPT-6.3 Astra Fast: Seven new Vitest cases failed as expected: incorrect UTC instants, wrong gap week, midnight cutoffs, lost western lesson and replayed missed start. Added named-zone validation, explicit versus implicit midnight resolution, zone-aware recurrence boundaries and checks across zone corrections.
- GPT-6.3 Astra Fast: All 72 unit tests passed (`45a9b11`). Confirmed local development has zero events, test and development have eight migrations. Added publishing and migration checks, including source lookup after a move.
- GPT-6.3 Astra Fast: Six expected failures in API/migration tests (missing zone and clock fields). The newly wired schema accepted valid named zones already, but the old storage path discarded them. Added the column mapping, reads, writes, PATCH merge, snapshots, private lookup and README examples.
- GPT-6.3 Astra Fast: Generated and reviewed `0008_event_time_zone.sql` (single defaulted non-null column). Applied to both local databases. Astro check clean, 23/23 API and migration tests passed (`36107e5`). Added reader tests using a Los Angeles browser without JavaScript.
- GPT-6.3 Astra Fast: 5 new reader checks failed on unconverted clocks, dates, missing labels and the second calendar action. Added a separate Dutch schedule from resolved instants, local recurrence labels, calendar exports from actual bounds and a Dutch end-only reminder.
- GPT-6.3 Astra Fast: Wired the agenda, reader, mixed attendance and calendar choices. Four browser cases passed; archive case reset the next API connection. Timed its 2099 archive query: 6119ms to expand 73 years of unrelated series versus 14ms for 2027, exceeding keep-alive. Changed the far-future assertion to use the single listing's exact `byPath` expiry boundary and retained browser coverage of the actual archive. Added an autumn rollback case to catch reversed time ranges.
- GPT-6.3 Astra Fast: Shifted-day and archive case now passes. Confirmed UTC 00:45–01:15 during rollback showed “02:45 – 02:15 uur”. Distinguished zomertijd/wintertijd on intervals crossing the repeated hour.
- GPT-6.3 Astra Fast: `npm test` 72 passed, development Playwright 66 passed, Astro diagnostics 0 errors/warnings/hints, build and diff checks clean. Both databases have nine migrations, development still empty. Reader snapshot `a451aa5`. Prepared a disposable preview schema for visual checks.
- GPT-6.3 Astra Fast: Built Playwright 66/66 passed. Launched the independent review and inspected the approved example in the isolated built preview. 320/390/768/1440px with four browser zones matched; five examples showed the same Dutch times, all calendar targets ≥44px, no horizontal overflow. A mixed list at 320px left “uur” on a separate line with its label. Range probe measured 104+25px split, then a single 132px line with flex wrapping; reused the main label layout.
- GPT-6.3 Astra Fast: Rebuilt and verified the mixed range at 320px in Chromium without JavaScript (single 132px line). Layout detector clean. Isolated preview at `http://127.0.0.1:4336/studiecentrum-de-bron/de-uitleg-van-al-fatiha` returned 200; snapshot `2dcd9f8`.
- GPT-6.3 Astra Fast: Independent review returned five important edge cases and a test coverage gap. No declined items. Added sequential reconfirmation, frozen move, extreme year, fifth weekday and repeated-hour regressions plus explicit all-online exception coverage.
- GPT-6.3 Astra Fast: Reproduced all five issues: three Vitest and two Playwright failures. All-online changed start already suppressed the DST note. Made the edit boundary scan inspect prior suppressed slots, protected source dates occupied by frozen moves, and validated edge-year Dutch and iCalendar projections.
- GPT-6.3 Astra Fast: 75/75 Vitest passed including the three review regressions. For a full preview, inspect the next annual offset cycle without expanding an indefinite series. Resolve repeated Dutch clocks individually in the agenda, reader, reminders and accessible calendar actions.
- GPT-6.3 Astra Fast: All nine timezone browser cases passed, including repeated Dutch 02:30 labels and exports one hour apart, the fifth occurrence crossing midnight and all-online exception suppression. 75 unit cases passed, Astro check and layout scan clean. Documented supported years, repeated clocks and variable weekdays.
- GPT-6.3 Astra Fast: Review resolved, final snapshot `56fe548`. Final verification: 75/75 unit, 69/69 development and 69/69 built Playwright, Astro check/build and diff checks clean. Refreshed the isolated preview on port 4336 and visually checked 320px autumn agenda and detail labels plus the approved Riyadh example. No project Git branch or deployment.
