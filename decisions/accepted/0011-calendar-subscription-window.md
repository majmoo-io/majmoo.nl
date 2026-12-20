# 0011: Include 90 days of recurring lessons in the calendar subscription

Created by: GPT-6.3 Astra Fast
Date: 2026-12-20
Context: [Recurring lessons](0006-recurring-lesson-duration.md), [Dutch time](0007-dutch-time-for-readers.md)

## Context

Visitors want to see what they could attend while planning their week in their own calendar app. Some series have no end date. Others require the publisher to confirm that lessons will continue.

## Decision

Offer one subscription to the whole upcoming Majmoo.nl agenda in v1. Include every published upcoming one-off event, even beyond 90 days. For recurring lessons, include confirmed dates in a rolling 90-day window. Respect moves, cancellations, breaks, end dates and confirmation deadlines.

## Alternatives considered

- **Next four dates:** Matches the detail page but covers just four days for a daily lesson.
- **Repeat indefinitely:** A calendar app could show lessons beyond the organiser's confirmation deadline.

## Consequences

As the window advances, subscribers receive newly eligible dates when their apps refresh. The reader keeps its existing limits. City, language and search filters apply only to browsing the website.
