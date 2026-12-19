# International Lesson Times Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish international lessons on their original clock and show Dutch time consistently.

**Architecture:** Resolve the source schedule with Temporal. Store the zone beside the local dates and compute a separate display schedule from the actual instants, keeping calendar and historical identities in the source calendar.

**Tech Stack:** Astro, TypeScript, Temporal, Zod, Drizzle/Postgres, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-international-lesson-times-design.md`

## Global Constraints

- Default `Europe/Amsterdam`; no new dependency. No device-time conversion.
- Preserve existing paths, history, private API safety, partial schedules and stable artwork.
- Use external review snapshots only; this project directory has no Git repository.

## Review Focus

- Local midnight may be a gap, or Amsterdam may already be on another day.
- Edits at different local dates must not replay old lessons or lose future ones.
- A second Dutch 02:30 must export at the correct instant.
- Two lessons can share a Dutch date; exports and popovers must remain distinct.
- An exception can change attendance or start time without any daylight-saving change.

### Task 1: Resolve source schedules and recurrence

**Files:** `src/catalog/schedule.ts`, `src/catalog/recurrence.ts`, `tests/schedule.test.ts`, `tests/recurrence.test.ts`, `tests/calendar.test.ts`.

**Interfaces:** Consumes `Schedule`; produces `timeZone?: string`, `bounds(s: Schedule)` with absolute bounds and source-local occurrence generation.

- [x] Test `bounds({date:'2027-03-19',startTime:'20:00',timeZone:'Asia/Riyadh'})` → `17:00Z`, clock gaps, confirmation, edits, history, midnight gaps and repeated-clock export.
- [x] Run `npm test`. Expected: new source zone cases fail.
- [x] Validate names, resolve explicit clocks and day boundaries separately, and use the zone for all recurrence calendar calculations. Preserve the previous template when freezing occurrences.
- [x] Snapshot `Resolve source-zone lesson times`. Run `npm test`. Expected: all pass.

### Task 2: Persist and publish

**Files:** `src/server/{schema,event-details,events,public-events}.ts`, `drizzle/0008_event_time_zone.sql` and metadata, `tests/{publishing,migration}.spec.ts`, `README.md`.

**Interfaces:** Consumes Task 1 `Schedule.timeZone`; produces `events.timeZone: string` and source-clock lookup fields.

- [x] Test `time_zone: 'Europe/Amsterdam'` on a migrated event, retry, PATCH omission, zone correction, source lookup, and 422 for `CST` and bad edits.
- [x] Run `npm run e2e -- tests/publishing.spec.ts tests/migration.spec.ts`. Expected: missing zone in existing records and international lookup.
- [x] Add non-null default, generate migration with `npm run db:generate -- --name=event_time_zone`, apply via `npm run db:test`, wire write, lookup and public details. Document source dates.
- [x] Snapshot `Publish and persist lesson time zones`. Run the same Playwright selection. Expected: all pass.

### Task 3: Render Dutch time end to end

**Files:** `src/catalog/{schedule,calendar,location}.ts`, `src/server/public-events.ts`, `src/components/{Agenda,EventDetail,EventRow,CalendarAction}.astro`, `src/pages/[org]/[slug]/[date].ics.ts`, `tests/agenda.spec.ts`, `PRODUCT.md`, `DESIGN.md`.

**Interfaces:** Consumes source fields and resolved instants; produces Dutch `display` dates and times, retaining source dates for identity.

- [x] Cover Riyadh `20:00` → `18:00` then `19:00`, the online-only label, mixed attendance, shifted day/weekday, archive, separate exports on one Dutch date, and exception notes.
- [x] Run `npm run e2e -- tests/agenda.spec.ts`. Expected: missing labels and untranslated dates.
- [x] Project Dutch dates from instants; render agreed online details and explain real clock changes. Preserve source action identity. Check mobile through desktop against approved code mock.
- [x] Snapshot `Show Dutch lesson dates and online clock context`. Run `npm test`, `npm run check`, `npm run build`, `npm run e2e` and `E2E_BUILT=1 npm run e2e`. Expected: clean diagnostics, build and suites.
