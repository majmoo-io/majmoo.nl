# 0004: Use permanent, readable agenda links

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Approved navigation design](../../docs/superpowers/specs/2026-12-17-readable-agenda-links-design.md), [publishing model](0001-agent-first-catalog.md)
Extended by: [Event addresses and co-organisers](0005-event-addresses-and-co-organisers.md), [URL-safe agenda addresses](0019-url-safe-agenda-links.md) (replaces only the rule that segments keep letters from any script)

## Context

The archive shared the homepage's canonical URL. An event link exposed a UUID without identifying the organiser or subject.

## Decision

Use `/` for upcoming events and `/afgelopen` for past events, each with its own canonical URL. Assign `/<org-slug>/<event-slug>` at first publication. When the organiser is unknown, the user chose `/agenda/<event-slug>`. Keep the assigned path through corrections. Preserve the UUID for existing links and flyer versions.

## Alternatives considered

- **Use the venue as a fallback:** The venue might not organise the event.
- **Require an organiser:** An otherwise valid event would have to wait for publication.
- **Rebuild the URL from the latest title:** Previously shared links could break.

## Consequences

- The publishing API's `url` is the permanent share link. Search terms and city filters stay in the query string on their own agenda period.
- Repeated titles get a date, then a number if needed. Withdrawn paths remain reserved. Existing UUID links redirect while published and return 404 after withdrawal.
- The organisation segment provides context without creating a public profile. A link can retain the original spelling or `/agenda` after an edit.
