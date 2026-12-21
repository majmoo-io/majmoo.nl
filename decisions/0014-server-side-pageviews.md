# 0014: Count public pageviews from the Majmoo.nl server

Created by: GPT-6.3 Astra Fast
Date: 2026-12-21
Context: [Current Umami integration](accepted/0012-use-umami-cloud.md), [Privacy and pageviews design](../docs/superpowers/specs/2026-12-21-site-pageviews-design.md), [Umami server-side reporting](https://docs.umami.is/docs/guides/send-server-side-events)

## Context

The owner needs pageviews for every current and future public page, including each lecture, and chose to keep the Umami dashboard. Unique visitor counts are unnecessary. The existing browser script would expose visitor network and device information to Umami.

## Decision

Report successful public page loads from the server to the existing Umami property. Send the public path and fixed site information. Keep search terms, query strings, fragments and visitor details out of the report. Provide a Dutch notice and a browser-specific opt-out. Keep production reporting disabled pending review of the visitor privacy setup.

## Alternatives considered

- Local daily counters avoid external reporting but require another way to read the totals.
- The browser tracker supports visitor analysis beyond the owner's requirements.

## Consequences

Umami receives a path and observes when the server reports a view. Only pageview statistics are meaningful. A browser can decline future counting with a preference cookie. Each new public page inherits counting; future private or sensitive routes need explicit protection. No change to the live switch follows from proposing this decision.
