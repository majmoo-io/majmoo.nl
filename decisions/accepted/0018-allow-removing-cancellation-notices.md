# 0018: Let the editor remove a cancellation notice

Created by: GPT-6.3 Astra Fast
Date: 2026-12-22
Context: [Visible cancellations](0017-show-cancelled-lessons-in-place.md), [Cancelled lessons design](../../docs/superpowers/specs/2026-12-22-cancelled-lessons-design.md)

## Context

Withdrawing a listing locks it against further edits. Once explicit cancellations leave a public notice, a mistake could remain visible until the event ends.

## Decision

The owner chose to let the editor remove a notice immediately for a one-off event or a whole series. The event stays withdrawn. Require the current revision and keep the original paths reserved.

## Alternatives considered

- Keeping cancellation final preserves the existing lock but leaves an erroneous notice in public view.
- Restoring the listing could invite people to an event whose status still needs checking.

## Consequences

Allow only the change from an explicit cancellation to a silent withdrawal. Keep other edits to withdrawn listings blocked. Retire pending drafts in the usual way. Anything already posted to WhatsApp needs a manual correction. A single cancelled date in a published series keeps its existing reset action.
