# 0001: Use an application database and private publishing API

Created by: GPT-6.2 Sol Fast
Date: 2026-12-17
Context: [Majmoo.nl agenda design](../../docs/superpowers/specs/2026-12-17-majmoo-agenda-design.md)

## Context

The first release is a public agenda. An agent needs to find existing speakers, venues, and organisations and link listings to those records before publishing.

## Decision

Use an application-owned database with a private API for reference lookup and direct event publishing. Valid listings go live immediately. Only event listings have public pages.

## Alternatives considered

- **Headless CMS:** Adds a ready-made browser editor and agent API, but the first release does not need the editor or another service.

## Consequences

The app owns validation, reference matching inputs, and the publishing interface. The API gives the agent a way to reuse reference records and fix published listings without providing direct database access.
