# 0014: Count public pageviews from the Majmoo.nl server

Created by: GPT-6.3 Astra Fast
Date: 2026-12-21
Supersedes: [0012: Use Umami Cloud for pageview analytics](../superseded/0012-use-umami-cloud.md)
Context: [Privacy and pageviews design](../../docs/superpowers/specs/2026-12-21-site-pageviews-design.md), [Umami server-side reporting](https://docs.umami.is/docs/guides/send-server-side-events)

## Context

The owner needs pageviews for every current and future public page, including each lecture, and chose to keep the Umami dashboard. Unique visitor counts are unnecessary. The existing browser script would expose visitor network and device information to Umami.

## Decision

Report successful public page loads from the server to the existing Umami property. Send the public path and fixed site information. Keep search terms, query strings, fragments and visitor details out of the report. Provide a Dutch notice and a browser-specific opt-out.

## Alternatives considered

- Local daily counters avoid external reporting but require another way to read the totals.
- The browser tracker supports visitor analysis beyond the owner's requirements.

## Consequences

Umami receives a path and observes the server's connection and report time. Pageview totals are approximate. Visitor, session, location and device statistics cannot describe the audience. A visitor can decline future counting with a first-party preference cookie. Each new public page inherits counting; private or sensitive routes need explicit protection.

On 2026-12-21 the owner approved activation with Majmoo.nl as operator, info@majmoo.nl as contact, legitimate interest in measuring page popularity, Umami's standard processing terms and six-month Hobby retention. A separate process with restricted network access forwards the reports so the web application needs no direct Internet access. See the [operating instructions](../../README.md#pageviews-and-privacy).
