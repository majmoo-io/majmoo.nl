# 0007: Display lessons in Dutch time

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Recurring lessons](0006-recurring-lesson-duration.md), [approved preview](../../tasks/done/0013-dutch-time-mock.md)

## Context

An international organiser may announce a recurring online lesson at a fixed local time. Their calendar and the Netherlands may observe different clock changes.

## Decision

Keep the organiser's local schedule and named time zone. Show the corresponding date and time in Europe/Amsterdam to every visitor. Label the clock “(Nederlandse tijd)” on the detail page only for online-only lessons.

## Alternatives considered

- Device time would make shared listings disagree for readers in different countries.
- A timezone selector would add a preference that visitors must check before comparing listings.
- Converting the first date once and repeating the result would drift at clock changes.

## Consequences

Resolve each occurrence independently. Group the agenda by Dutch day, keep source dates for editing and identity, and export timed calendar entries at the actual instant.
