# 0006: Support both fixed and open-ended recurring lessons

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Publishing model](0001-agent-first-catalog.md), [event addresses and co-organisers](0005-event-addresses-and-co-organisers.md)

## Context

Some announcements specify how many weeks a lesson will run or give a last date. Others give only a weekly schedule. The publisher should be able to enter either kind once.

## Decision

Support a known duration in weeks, a known end date, or an open-ended series that can be stopped manually. Also support periodic reconfirmation when the publisher wants to check whether the lesson is still running.

When reconfirmation is enabled and overdue, automatically pause the series. Hide upcoming lessons on the agenda and under every organiser’s share link until the publishing agent reconfirms the series. Keep past lessons in the archive. Series without a reconfirmation requirement follow their chosen end condition.

Show only the next occurrence of each series on the upcoming agenda, with a recurrence label such as `Wekelijks op woensdag`. Show subsequent dates on the lesson page.

## Alternatives considered

- **Require an end date:** The publisher would have to invent one for an ongoing lesson.
- **Always repeat until stopped:** A fixed course could continue to appear after its announced final week.
- **Enter each date separately:** This repeats the same publishing work every week.
- **Flag overdue series internally but keep publishing:** Visitors could travel to a lesson that is no longer running.
- **Show every occurrence for the next four weeks:** Repeated rows for the same lesson would make other events harder to find.

## Consequences

The publishing agent needs to be able to find and stop an existing series. Knowing the last date and checking whether the schedule is still current are separate questions.

An overdue check pauses publication without deleting the schedule. Reconfirmation can resume upcoming lessons only while the series is still active; it cannot undo a manual stop or extend a fixed course.
