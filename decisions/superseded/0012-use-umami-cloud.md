# 0012: Use Umami Cloud for pageview analytics

Created by: GPT-6.2 Sol Fast
Date: 2026-12-21
Superseded by: [0014: Count public pageviews from the Majmoo.nl server](../accepted/0014-server-side-pageviews.md)
Context: [Umami tracker configuration](https://docs.umami.is/docs/tracker-configuration), [Umami privacy policy](https://umami.is/privacy), [Umami data processing agreement](https://umami.is/dpa)

## Context

The owner supplied an Umami Cloud tracker to measure use of the public agenda.

## Decision

Use the supplied property for pageviews on Majmoo.nl. Exclude URL query strings and fragments so the public agenda's search terms and filters are not sent. Use the same tracker for the agenda, archive and event pages.

## Alternatives considered

- Use the default snippet without URL filtering. That would send the agenda's free-text search terms and is unnecessary for measuring pageviews.

## Consequences

The server renders the tracker only when `UMAMI_ENABLED=true`, and the tracker sends pageviews only on the canonical hostname. Collection is off by default. Umami Cloud handles pageview data, including transient IP processing. Decide and document the visitor privacy setup before enabling collection on the live site.
