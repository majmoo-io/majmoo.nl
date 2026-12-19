# Majmoo.nl navigation and stable type Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop font jumps and give both periods and all event pages stable, descriptive URLs.

**Architecture:** Keep server-rendered links. Use a shared agenda component for two routes and a stored, unique event path allocated at publication. Keep the UUID for backwards compatibility and flyer checks.

**Tech Stack:** Astro 7, TypeScript, PostgreSQL 17, Drizzle, Playwright, Node 24.

**Spec:** [Approved public contract](../specs/2026-12-17-readable-agenda-links-design.md)

## Global Constraints

- Preserve the Dutch Resonance Split layout, Majmoo.nl branding, private reference data, revision handling, and original flyer lifecycle.
- No production deployment. This workspace has no Git repository; record verified checkpoints in task 0003 in place of project commits. Use test resources only for fixtures.

## Review Focus

1. Manrope arrives late: text already visible must stay put.
2. No JavaScript or filtered legacy bookmark: keep search, city and period together.
3. Missing organiser and reserved or non-Latin names: usable links without route conflicts.
4. Parallel publication and repeated titles: retries converge, separate occurrences get separate links.
5. Renamed or withdrawn event: preserve the first path, never redirect a visitor to another event.

---

### Task 1: Load the brand font without a visible swap

**Files:** `src/layouts/Site.astro`, `src/styles/global.css`, `tests/shell.spec.ts`.

**Interfaces:** One bundled URL shared by the anonymous font preload and `@font-face`.

- [x] Reproduce with a delayed font, asserting `expect(afterWidth).toBe(beforeWidth)` after fallback text has painted. Run `npm run e2e -- tests/shell.spec.ts` and confirm failure.
- [x] Use the archived Manrope WOFF2 via a fingerprinted asset and `font-display: optional`; keep the existing weights and fallbacks.
- [x] Rerun the test; check the built response for early loading, immutable caching, and no repeated transfer.

### Task 2: Give the archive its own page

**Files:** `src/pages/index.astro`, `src/pages/afgelopen.astro`, `src/components/Agenda.astro`, `src/components/AgendaFilters.tsx`, `src/server/public-events.ts`, `tests/agenda.spec.ts`.

**Interfaces:** `agenda(params: URLSearchParams, now: Date, past: boolean)`; the route supplies `past` to the shared page and filters.

- [x] Add failing archive tests: `expect(old.status()).toBe(301)`, `expect(location).toBe('/afgelopen?q=les&stad=Utrecht')`. Check title, canonical, period switching, form action and filter reset with and without scripts. Run `npm run e2e -- tests/agenda.spec.ts`.
- [x] Move shared rendering to `Agenda.astro`. Use `/` and `/afgelopen` for links, forms and reset. Forward existing filter values on legacy redirects.
- [x] Rerun agenda tests, including the Amsterdam expiry boundary.

### Task 3: Allocate and serve permanent event paths

**Files:** `src/server/{schema,events,public-events}.ts`, `drizzle/0003_event_paths.sql` and generated metadata, `src/components/EventRow.astro`, move `src/pages/agenda/[slug].astro` to `src/pages/[org]/[slug].astro`, `tests/{publishing,agenda}.spec.ts`, `README.md`.

**Interfaces:** `events.publicPath` is a unique, immutable two-segment path starting with `/`. Public links and private `Receipt.url` use it; `Receipt.slug` remains the UUID. `byPath(path: string)` and `bySlug(slug: string)` return published events only.

- [x] Test the example path, `/agenda` fallback, accents, Arabic, reserved names, simultaneous creates, duplicate dates, edits and withdrawal. Assert `expect(retry.url).toBe(created.url)`, `expect(new Set(urls).size).toBe(3)`, and check old UUID → 301 → canonical detail, then both 404. Run `npm run e2e -- tests/publishing.spec.ts tests/agenda.spec.ts` for red.
- [x] Generate the migration and backfill existing records using the same PostgreSQL path allocator as publication. Use the date then a numeric suffix on conflicts; protect with a unique constraint and retry conflicts without changing the existing event-key semantics. Run `npm run db:test` on populated test data.
- [x] Use the stored path in API receipts, rows and detail lookup. Redirect legacy UUID links; use expiry for the back link. Document URL behaviour and run the focused tests again.
- [x] Run `npm run db:migrate`, `npm test`, `npm run check`, `npm run build`, `npm run e2e`, `E2E_BUILT=1 npm run e2e`. Verify the original preview URLs and font behaviour on the rebuilt server.
