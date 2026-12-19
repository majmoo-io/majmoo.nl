# 0005: Store the event address separately and let each organiser share a link

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Publishing model](0001-agent-first-catalog.md), [permanent agenda links](0004-readable-agenda-links.md)

## Context

An organisation can operate without a physical address or hold an event elsewhere. Most events have one organiser, but several organisations can run a lesson together and each should be able to share its own link.

## Decision

Keep three collections: events, speakers and organisations. Store the location on the event itself. An organisation’s own address is optional. Remove the need to create or link a venue.

An event can have zero or more organisations. For a joint event, the first organisation listed is primary. Its URL is the agenda link and the canonical URL for search engines. Each organiser's URL opens the same event directly, using one event slug available under every participating organisation. With no organiser, keep the `/agenda` fallback from decision 0004.

## Alternatives considered

- **Reusable venues:** A separate location record adds work when a name and address suffice.
- **One published event per organiser:** Duplicates would clutter the agenda and require separate corrections.
- **A neutral `/agenda` URL for joint events:** This adds a third URL for two organisers. The first organiser’s link already serves that purpose.

## Consequences

- Publishing order expresses the primary choice without a separate flag. Each listing has one schedule, address, flyer and revision history.
- If an event slug is taken under any co-organiser, choose the same alternative for all of them. Unrelated organisations can reuse the short slug.
- Multiple URLs do not introduce public organisation pages.
