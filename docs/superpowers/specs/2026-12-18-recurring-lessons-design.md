# Majmoo.nl — recurring lessons

Approved 2026-12-18 · [Recurring lesson decisions](../../../decisions/accepted/0006-recurring-lesson-duration.md) · [Event addresses and co-organisers](2026-12-18-event-addresses-and-co-organisers-design.md)

## Purpose and approaches

Enter a weekly lesson once. Visitors should find the next time they can attend without scanning repeated copies of the same lesson. The agent should be able to correct a date or end the series without rewriting the past.

The user chose **one upcoming row per series** with a recurrence label and later dates on the detail page. Showing every date for the next four weeks would help people browse ahead, but crowd out other lessons. Manually publishing a separate event each week repeats the work the user wants to eliminate.

The user also chose a fixed duration in weeks, a last date, or an open-ended series with a manual stop. Optional reconfirmation pauses publication automatically when overdue. The remaining details below are proposed defaults.

## Public behaviour

```text
Aankomend
Woensdag 6 januari
19:30  Uitleg van Kitab at-Tawhid
       Abu Yusuf / Rotterdam
       Wekelijks op woensdag

On the lesson page
Woensdag 6 januari 2027 · 19:30 uur
Wekelijks op woensdag
Volgende lessen
Woensdag 13 januari · 19:30 uur
Woensdag 20 januari · 19:30 uur
Woensdag 27 januari · 19:30 uur
```

- Keep the existing Dutch agenda layout. For each series, select the earliest eligible lesson that has not expired, including one in progress. Use that lesson's actual time, speaker and event location for sorting, search and city filtering. Filtering cannot promote a different week. At expiry, the next eligible lesson takes its place without republishing. One-off events behave as before.
- Each organiser’s stable series URL opens the same detail page. Use the first organiser’s URL for the agenda and canonical tag, or `/agenda/<slug>` when there is no organiser. Show the next lesson and up to three later confirmed dates in chronological order. Indicate changed times or locations beside the affected date. Omit empty sections.
- `/afgelopen` lists each elapsed, published occurrence on its actual date. Its link adds `/YYYY-MM-DD` to the series path and opens that date’s details with a back link to the archive. Use the actual local start date. Resolve old organiser paths through the series' path history, preserving the date. The dated canonical uses the primary path plus the same date. Unknown, skipped, future or withdrawn dates do not produce archive pages.
- A series awaiting confirmation has no upcoming row. Its shared page says `De volgende les is nog niet bevestigd.` and hides future details and the flyer. A stopped or finished series says `Deze lessenreeks is afgelopen.` If a lesson has already started, keep that lesson, its location and flyer visible until its normal expiry, then show the appropriate message. Suppress later dates immediately. Keep the archive accessible. Full withdrawal is a separate action that makes every related page and flyer unavailable immediately.

## Scheduling and exceptions

- The first event date anchors the schedule. Support daily, weekly, every two weeks and monthly. Use `Europe/Amsterdam` calendar arithmetic so 19:30 stays 19:30 across clock changes. Monthly means the same day of the month; skip months missing that day. Reuse existing local time, date-only, overnight and expiry rules. Reject an invalid first time. Skip a later clock-gap time rather than shifting it silently; expose it to the agent for correction. Use the earlier instant for repeated times.
- **Joining an existing series:** Allow an earlier first date to establish the pattern. Include an in-progress lesson and future eligible dates, but never generate archive entries for lessons that had already ended when the agent first published the series. Previously listed one-off lessons keep their own history.
- A duration of N weeks ends just before the start date plus N calendar weeks. A last date includes lessons starting that day. Omit both to continue until stopped. Do not combine these limits or confuse the series limit with an individual overnight lesson’s end date. A six-week course with one cancelled week still ends on schedule.
- Allow the agent to cancel or move one future lesson by its original scheduled date, or change its time or event location. Keep the original date as its private identity. Reject moves outside the series, into the past or onto another occurrence’s actual date. A moved lesson appears once, on its new date. An exception survives a retry. Allow inclusive date ranges to skip holidays and resume on the next regular date.
- Holiday breaks use the actual local start date. A Wednesday lesson moved to Friday still runs if only Wednesday is in the break. A break including Friday suppresses it, preserving the move if the break is later lifted before Friday. A cancelled lesson stays cancelled.
- Apply edits to shared details and time from the next unstarted lesson forward. Preserve existing explicit exceptions, and reject contradictory edits rather than silently deleting them. Keep the original recurrence anchor and cadence fixed; a different repeating pattern starts a new series after stopping the old one.
- An agent may shorten or extend an unfinished series, or change its reconfirmation policy for future starts. Count weeks from the original anchor. Do not remove elapsed or ongoing lessons. An ended or manually stopped series cannot be extended or resumed by editing it. Publish a new series to restart it.

## Confirmation and stopping

Reconfirmation is opt-in. The agent can specify a positive interval in calendar months, for example three. Show the next deadline and effective status in private lookup, including a way to list series awaiting confirmation. Measure the first interval from the later of the first lesson date and the local publication date, so adding a long-running class does not make it immediately overdue. Use Amsterdam midnight at the start of the due date. An explicit confirmation starts a new interval from the confirmation date. Enabling checks later starts the first interval on that edit date. Changing an existing interval keeps the same starting point. Once overdue, require an explicit confirmation before changing or disabling checks. No reminder service or automated external verification is required.

Only publish starts before the deadline. The agent may confirm early. When no further start is confirmed, omit the upcoming row and show the unconfirmed message. A lesson already in progress can finish. At the deadline the pause applies even if nobody visited the site. Late confirmation resumes with the next unstarted scheduled lesson. Never backfill the missed interval as lessons that took place. Stopping permanently blocks new starts. Confirmation cannot undo a stop, cancellation, holiday break or fixed end.

## Publishing and storage

Build on the co-organiser work in task 0005. A series is an event with an optional recurrence rule, one stable key, UUID, revision, ordered organisers, address and share links. Existing events have no recurrence. Never infer a series from repeated titles. Reuse private create, search, correction, withdrawal and versioned flyer handling. A series-wide flyer is the current original; do not resurrect replaced versions on archive pages.

Expose the rule, status, next eligible date, exceptions and confirmation deadline to the authenticated agent. Search by an occurrence date must recover the owning series and its revision. Use the current revision for exceptions, corrections, confirmation and stopping. Same-key retries return the existing series; concurrent mutations have one winner. A correction does not implicitly reconfirm a series.

Derive dates on the server from the rule and exceptions, without relying on weekly jobs or generating unbounded rows. Keep enough history to reproduce previous lesson details and eligibility even across periods without requests. For example, freeze started occurrences when the schedule or shared details change and calculate the rest on demand. Preserve historical name and location snapshots, avoid exposing internal IDs and never archive suppressed dates. The builder chooses the exact schema, API payloads, query strategy and helpers.

## Acceptance checks

- A weekly series appears once, rolls over at expiry, displays later dates on its shared page, and records the correct past dates even with no visits between weeks.
- Cover a historical start without invented archive entries, week limits, inclusive ends, an extension before expiry, overnight expiry, short months, both Amsterdam clock changes, moving a date into or out of a break, cancellation, one-off address changes and permanent stop during a lesson.
- Check before, at and after the confirmation deadline, including an ongoing overnight lesson, policy edits, late reconfirmation, a fixed end during a pause, no retroactive lessons and uninterrupted series without checks.
- Verify co-organiser links, primary canonical, historic bookmarks, search, city filters, responsive layout, duplicate create, competing edits, flyer replacement and withdrawal on development and built servers.
