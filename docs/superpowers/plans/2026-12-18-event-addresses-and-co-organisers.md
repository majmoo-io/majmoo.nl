# Majmoo.nl event addresses and co-organisers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish an event once at its actual location, with one share link per organiser and the first organiser’s link in the agenda.

**Architecture:** Store the event’s location directly. Keep ordered organiser snapshots and a registry of paths owned permanently by event key. Position zero selects the primary path, other positions serve the same event, and a null position keeps an old bookmark reserved.

**Tech Stack:** Node 24, Astro 7, TypeScript, PostgreSQL 17, Drizzle, Zod, Vitest and Playwright.

**Spec:** [Approved event addresses and co-organisers design](../specs/2026-12-18-event-addresses-and-co-organisers-design.md), [recurring lessons](../specs/2026-12-18-recurring-lessons-design.md)

## Global Constraints

- Both organisations and events accept no address, a partial address or a full address. Never infer one from the other.
- Include nullable `events.recurrence` JSONB in migration 0004. A series uses one key and one set of paths. Show only the next unexpired lesson in the agenda.
- Keep Dutch Resonance Split, `/`, `/afgelopen`, Amsterdam scheduling, private authentication, immediate publication, same-key retries, revision checks and UUID-based original flyers.
- Treat the database and app as one release. Work against isolated test resources before migrating development. No Git repository: record each verified checkpoint in [task 0005](../../../tasks/done/0005-event-addresses-and-co-organisers.md) and [task 0006](../../../tasks/done/0006-recurring-lessons.md).

## Review Focus

1. An organisation moves or clears its address: the event location and city filter stay accurate.
2. A legacy venue has partial overrides or lost its organiser flag: preserve effective details and surviving links without inventing organisers.
3. Equal or reserved organisation names race: each ID keeps a distinct, permanent slug.
4. Publishers send overlapping organiser lists in reverse order: both succeed with complete, internally consistent path sets.
5. A new co-organiser already uses a migrated, date-ending slug: the replacement is shared; every bookmark still reaches the right event.

---

### Task 1: Preserve old data and introduce the organisation API

**Files:** `src/server/{schema,references}.ts`, move `src/pages/api/private/places/[...id].ts` to `src/pages/api/private/organisations/[...id].ts`, `drizzle/0004_event_organisations.sql`, `drizzle/meta/{0004_snapshot,_journal}.json`, `tests/{migration,references}.spec.ts`.

**Interfaces:** Export `organisations`, `eventOrganisers`, `eventPaths` from `schema.ts`. `organisations` includes UUID `id`, immutable unique `slug`, name, aliases and nullable description, address, postalCode and city. `eventOrganisers` stores `(eventKey, organisationId, position, name, description)`; `eventPaths` stores `(path, eventKey, position)`. `events` owns nullable `locationName`, `address`, `postalCode`, `city`.

- [x] In `tests/migration.spec.ts` exercise the real SQL chain on empty and populated temporary schemas in the Playwright test database. Set a local search path and retarget explicit `"public".` references. Seed after 0003, including a dual-role place, a venue-only place, a withdrawn event with a cleared organiser flag, renamed references, duplicate names, speaker and flyer. Assert `expect(migrated).toMatchObject({ locationName:'Zaal', address:'Plein 9', city:'Leiden', postalCode:null })`, exact old paths at position zero, saved descriptions, preserved IDs/revisions and no venue-only organisation. Roll back or drop only the generated schemas.
- [x] Replace role tests with `organisation address is optional and editable`: create by name alone, add only a city, add a full address, clear fields with `null`, and check `expect(reloaded).toMatchObject({ id, slug, address:null, postalCode:null, city:null })`. Cover alias search, auth, invalid fields, slug immutability and concurrent same-name creation: `expect(new Set(slugs).size).toBe(2)`. Check `API` → `api-organisatie` and punctuation → `organisatie` in an isolated schema.
- [x] Run `docker compose up -d --wait`, then `npm run e2e -- tests/migration.spec.ts tests/references.spec.ts`. Confirm failure on the missing migration/endpoint.
- [x] Define schema keys and FKs: distinct organisations per event, unique positions per event in each relationship, path primary key, nullable positions only for historical paths. Run `npm run db:generate -- --name=event_organisations`.
- [x] Edit the generated SQL to rename `places` to `legacy_places` for recovery. Backfill flagged **or** referenced organisations in ID order, ordered snapshots from saved event fields and all existing paths before dropping replaced columns. Use `DROP EXPRESSION` on address/city to keep stored values, rename `venue_name`, and remove `next_event_path`. Preserve the existing `event_path_segment` normaliser.
- [x] Share `next_organisation_slug(name text) RETURNS text` between migration and creation. Handle `agenda`, `afgelopen`, `api`, `brand`, `flyers` with `-organisatie`, empty names after normalisation with `organisatie`, collisions with `-2`, `-3`, etc. Retry only unique slug races. Update `referenceRoutes(kind: 'speakers' | 'organisations')`, keeping strict input, literal search, and partial edits.
- [x] Run `npm run db:test` then the focused tests again. Record passing migration and reference checks in task 0005.

### Task 2: Publish and correct the event and all its links together

**Files:** `src/catalog/event.ts`, `src/server/{db,events,event-paths}.ts`, `tests/{schedule.test,agent,publishing.spec,agenda.spec}.ts`.

**Interfaces:** `EventInput.organiserIds: string[]`; `Receipt` adds `urls: string[]` with `url === urls[0]`. Export `Transaction` from `db.ts`. New `reservePaths(tx: Transaction, key: string, prefixes: string[], title: string, date: string): Promise<void>` owns path changes. Authenticated `findEvents` adds ordered `organiserIds` and four nullable location fields.

- [x] Update input and publishing tests. Assert `expect(eventInput.parse(listing).organiserIds).toEqual([])`. Reject `venueId`, `organiserId`, null lists, case-equivalent duplicates, unknown IDs, blank and NUL location values. Check omitted vs cleared fields, explicit snapshot refresh, same-key retries, stale revisions preserving all links, and speaker ordering. Move public HTML, redirect and 404 assertions from publishing into `agenda.spec.ts` for Task 4; retain private URL assertions using each returned organisation slug.
- [x] Test `co-organisers reserve one common suffix`: pre-claim only B’s path, then publish `[A,B]` and `[B,A]` concurrently for the same title and date. Assert `expect(suffixes.sort()).toEqual(['les-2027-01-15','les-2027-01-15-2'])`, both URLs per event, reversed order, and no partial claims. Use fresh organisation slugs and adjust existing exact receipt assertions.
- [x] Test `membership edits keep bookmarks`: seed a migrated-style path ending in a date and add a conflicting organiser while correcting the title to `Nieuw <topic>` and date to `2027-01-16`. Assert the same `nieuw-<topic>-2027-01-16` slug under both. Reorder, clear and restore the list, checking recovery by title/date and that unrelated edits leave `urls` alone.
- [x] Run `npm test -- tests/schedule.test.ts` and `npm run e2e -- tests/publishing.spec.ts` for failing input and receipt assertions.
- [x] Update strict creation/patch schemas, default lists only on creation, and replace place resolution with ordered organisation snapshots. Save only supplied event location values; `null` clears on PATCH. Keep all writes inside the existing key/revision transactions. Resolve links only for a winning create or an explicit replacement list.
- [x] In `event-paths.ts`, serialize path changes with one PostgreSQL transaction advisory lock, acquired in a separate statement before reading candidates. Check full paths against other event keys including withdrawn/history. Use `agenda` for no organisers and preserve UUID protection. Try the stored slug or normalised title (`activiteit` if empty), then corrected title plus date, then numbers from 2. Mark old rows historical and activate the complete ordered set, reusing only this event’s own reservations. Skip allocation when ordered IDs are unchanged.
- [x] Project ordered active paths with the event revision in one query after writes and on lookup/retry. Return absolute links for every receipt, including flyer and withdrawal. Keep UUID `slug`.
- [x] Run `npm test` and `npm run e2e -- tests/publishing.spec.ts`; record passing checks.

### Task 3: Schedule, confirm and stop recurring lessons

**Files:** `src/catalog/{recurrence,event}.ts`, `src/server/{schema,events}.ts`, `src/pages/api/private/events/[...key].ts`, `tests/{recurrence.test,publishing.spec}.ts`.

**Interfaces:** Optional `recurrence` with `frequency` daily/weekly/biweekly/monthly, optional `weeks` or `until`, `confirmEveryMonths`, `breaks` and `exceptions`. `occurrences(series: Series, details: Details, now: Date, past: boolean): Occurrence[]` returns elapsed starts or up to four next confirmed lessons. `Series` holds publication and confirmation times, rule, stop and frozen started lessons.

- [x] Test `rollover and limits`: weekly Jan 6 2027 for 6 weeks, Jan 13 cancelled, Jan 20 moved to Jan 22, Jan 27 holiday. Assert `expect(dates).toEqual(['2027-01-06','2027-01-22','2027-02-03','2027-02-10'])`. Exercise short months, biweekly, Amsterdam gaps/folds, overnight expiry, no archive before publication.
- [x] Test `overdue checks, policy changes and stopping`: assert no new starts after the deadline, no backfill on late confirmation, ongoing lesson preserved until expiry, and invalid edits rejected. Test date lookup, revision conflicts, status and snapshot retention over HTTP. Run `npm test -- tests/recurrence.test.ts` and publishing tests for red.
- [x] Derive local dates with Temporal from the anchor. Use actual dates for holidays, retain original dates for moves, validate collisions. Freeze started lessons on edits before changing the template, never generate to infinity. Keep confirmation and stop separate from withdrawal.
- [x] Add revision-guarded PATCH actions and authenticated date/status lookup. Use strict Zod validation for rules and edits. Rerun both suites and record a passing checkpoint.

### Task 4: Serve every organiser link and show only the event location

**Recurrence integration:** Test `series appears once`: upcoming row and Dutch recurrence label, three later dates at most, actual city filtering, paused/ended messages, dated archive link and invalid-date 404. Use `src/pages/[org]/[slug]/[...date].astro` and share `EventDetail.astro` between dated and undated links. Render series projections using Task 3 and document agent usage.

**Files:** `src/server/public-events.ts`, `src/components/EventRow.astro`, `src/pages/[org]/[slug].astro`, `src/styles/global.css`, `tests/{agenda,flyers}.spec.ts`, `README.md`, `PRODUCT.md`, existing temporary preview `majmoo-review.kx8p0S/demo.mjs`.

**Interfaces:** `PublicEvent.publicPath` is the primary path; `organisers: { name: string; description: string | null }[]` and optional event location fields replace venue/singular organiser. `byPath(path: string): Promise<{ event: PublicEvent; historical: boolean } | null>`; `bySlug` keeps its existing signature.

- [x] Test `joint listing renders once`: `await expect(rows).toHaveCount(1)`, both links return 200 without redirects, identical primary canonical, names and original flyer in order. Change primary and verify agenda, UUID 301 and canonical together. Check the original date-ending link after a collision and each removed link: `expect(old.status()).toBe(302)` with `no-store` directly to the new primary. Verify reactivated links return 200, then all links and flyer return 404 after withdrawal.
- [x] Test `event city is independent`: edit and clear organisation details, assert `await expect(main).toContainText('Voorbeeldstraat 12, 3011 AB Rotterdam')` and filter by Rotterdam. Check no organisational address appears for a location-less event. Cover postal-code-only, overnight and long multilingual names with `checkWidths(page)`.
- [x] Run `npm run e2e -- tests/agenda.spec.ts tests/flyers.spec.ts` and confirm failing route/location behaviour.
- [x] Select position zero once per event and aggregate ordered snapshots without exposing IDs. Resolve requested paths against published owners; encode redirect locations. Render `Organisator`/`Organisatoren`, descriptions and event-only address parts with no dangling separators. Use city, location name, address then postal code as row fallbacks.
- [x] Update publishing examples, product context and isolated preview fixtures for `/organisations`, `organiserIds`, optional addresses, `url` and `urls`. Preserve the seven sample UUIDs and include a joint example.
- [x] Rerun focused tests, `npm run check`, `npm run build`, `npm run e2e` and `E2E_BUILT=1 npm run e2e`. Require clean diagnostics and passing suites.
- [x] Verify both share links, archive and historical bookmarks in the isolated preview. Apply `npm run db:migrate` to development with no fixture writes. Record results and complete the independent final review.
