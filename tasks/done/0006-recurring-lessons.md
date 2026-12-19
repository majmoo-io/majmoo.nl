# 0006: Publish a recurring lesson once

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Event addresses and co-organisers](../../docs/superpowers/specs/2026-12-18-event-addresses-and-co-organisers-design.md), [Amsterdam schedule](../../src/catalog/schedule.ts), [current publisher](../../src/server/events.ts)

The user wants to enter a weekly lesson once rather than publishing each week by hand. Coordinate recurrence with the approved event and organisation design before implementation.

## Remaining

- [x] Check the existing schedule, publication and agenda behaviour.
- [x] Agree which end conditions recurring lessons need to support.
- [x] Decide what happens to upcoming dates when an optional reconfirmation is overdue.
- [x] Agree how many upcoming dates appear in the agenda.
- [x] Document exceptions, changes to future dates, archive behaviour and share links under each organiser.
- [x] Check the design with a fresh reviewer and address open cases.
- [x] Get approval of the written design and proposed defaults.
- [x] Coordinate the implementation plan with task 0005 and verify recurring publication and date-specific changes.
- [x] Resolve the independent final review and close the combined release.

## Scratchpad

- GPT-6.3 Astra Fast: User requested implementation of both changes as discussed. Integrated calendar, storage, agent and public checks into the shared implementation plan.

- GPT-6.3 Astra Fast: Created this task when the user added recurring weekly lessons during review of the co-organiser plan.
- GPT-6.3 Astra Fast: Each event currently has its own key, date, revision, share path and expiry. The agenda groups by calendar day and moves listings into the archive at their Amsterdam expiry. The original release deliberately left series out. Proposed one weekly schedule producing dated lessons, with a choice about unbounded series versus a renewal period.
- GPT-6.3 Astra Fast: The user needs all three options, including courses announced for a number of weeks and ongoing lessons that can be stopped manually. Recorded [decision 0006](../../decisions/accepted/0006-recurring-lesson-duration.md). Proposed making a periodic check optional independently of how the series ends. The interval and overdue behaviour are still open.
- GPT-6.3 Astra Fast: The user chose automatic pausing when a required reconfirmation is overdue. Updated decision 0006 to cover upcoming dates on all public links, preserved history and the difference between pausing and stopping. Next: settle how many upcoming dates a recurring lesson should occupy in the agenda.
- GPT-6.3 Astra Fast: User chose option A: show only the next occurrence of a series on the agenda with a recurrence label, and later dates on the detail page. Recorded in decision 0006.
- GPT-6.3 Astra Fast: Drafted the [recurring lessons design](../../docs/superpowers/specs/2026-12-18-recurring-lessons-design.md). The additional date count, exception behaviour, dated archive links, confirmation timing and scheduling defaults are proposals for review.
- GPT-6.3 Astra Fast: Requested a read-only builder check. Verified 87 local links in 27 documents and used the project's Temporal library to check all four January 2027 Wednesdays and the example three-month deadline (6 April at Amsterdam midnight). Recorded the dependency on the co-organiser path model in task 0005.
- GPT-6.3 Astra Fast: Addressed the four reviewer questions in the proposed design. A past anchor establishes the pattern without inventing history. Future policy changes cannot bypass an overdue check or restart a finished series. Breaks use the actual date after moves. A stop or overdue check lets a current lesson finish. Awaiting design approval.
- GPT-6.3 Astra Fast: Publication initially returned 422 and no calendar module existed. Implemented the Amsterdam calendar, frozen history on edits, private date/status lookup and guarded corrections. Added regressions after a break covering all remaining dates blocked reopening and a move could target a started date. All 54 unit checks and the series HTTP check passed. Repeating the publishing suite exposed a test using a previously reserved /agenda path; gave its corrected title a unique suffix.
- GPT-6.3 Astra Fast: The publishing suite then passed 16/16. Added public projections and documentation. Verified next-date filtering, rollover, following lesson changes, paused/stopped states, revision conflicts, retained history on a dated link after an organiser change, replacement flyers and withdrawal. All 54 unit, 44 development E2E and 44 built E2E tests passed; Astro diagnostics and build clean. Inspected both preview layouts, including the holiday break that moves the next Saturday lesson to 2 January.
- GPT-6.3 Astra Fast: Independent review found moved final lessons could expire early or late, time edits and resets could erase unstarted lessons, skipped exceptions could block later edits, and a past DST gap could permanently prevent a valid time change. Reproduced each with failing tests, including a same-day missed lesson reappearing after confirmation. Use actual scheduled starts for expiry, reject corrections crossing the edit cutoff, retain missed dates and validate future wall-clock intervals independently of the historical anchor.
- GPT-6.3 Astra Fast: All review findings fixed in external snapshot e05a40b. Final runs: 61/61 unit, 45/45 development E2E and 45/45 built E2E passed, Astro check clean, build succeeded. Restarted the isolated preview and verified both organiser paths serve the same weekly lesson and canonical. All seven original UUIDs and the old archive link still redirect directly to 200 pages.
