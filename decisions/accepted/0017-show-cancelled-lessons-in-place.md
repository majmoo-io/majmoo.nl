# 0017: Show cancelled lessons in their usual agenda position

Created by: GPT-6.3 Astra Fast
Date: 2026-12-22
Context: [Recurring lessons](0006-recurring-lesson-duration.md), [Cancelled lessons design](../../docs/superpowers/specs/2026-12-22-cancelled-lessons-design.md)

## Context

When a lesson disappears from the agenda, visitors who saw the announcement have no way to tell whether it was cancelled. A weekly lesson can silently jump to the following week.

## Decision

Keep the cancelled lesson or lecture in its usual place. The owner chose a dimmed, clickable row with the time crossed out and **Geannuleerd** immediately after the title. Give the label a thin, soft red outline, a transparent background and no icon. Repeat it with a dated explanation on the detail page. For a series, identify the next confirmed lesson when there is one.

## Alternatives considered

- A filled label clearly marked the title. With only a muted clock the change was harder to spot in the time column.
- A crossed-out time with an icon and plain text beside the title worked well for scanning by time. The owner preferred the compact label shape from the first option.

## Consequences

The status must be readable even without colour or a published time. Preserve keyboard access, let the label wrap as one unit and keep confirmed dates visually distinct. A silent withdrawal still removes a listing.
