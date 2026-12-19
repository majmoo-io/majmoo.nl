# 0002: Use Astro for the public agenda and private API

Created by: GPT-6.2 Sol Fast
Date: 2026-12-17
Context: [Majmoo.nl agenda design](../../docs/superpowers/specs/2026-12-17-majmoo-agenda-design.md)

## Context

The first release is mainly a public agenda and event detail pages. The publishing agent needs an HTTP API and readers need to see newly published events without a site rebuild.

## Decision

Use Astro with TypeScript. Render the agenda and event detail pages on request, serve the private API through Astro endpoints, and use Astro's React integration for shadcn/ui.

## Alternatives considered

- **Next.js:** It also supports the required pages and API and would be a good fit for a React-heavy editing dashboard. The planned experience is primarily reading and browsing.

## Consequences

We can add client-side React to individual controls when needed. The hosting choice determines which Astro server adapter to use.
