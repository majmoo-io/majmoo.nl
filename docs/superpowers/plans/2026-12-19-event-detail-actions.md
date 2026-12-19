# Event detail actions implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a visitor save one lesson, open its actual address and find each organiser's social links.

**Architecture:** Extend the existing organiser snapshot alongside its description. Use the existing public event lookup and resolved occurrences for a dated calendar download and map/calendar links. Render the controls and ruled headings in Astro.

**Tech Stack:** Astro SSR, TypeScript, PostgreSQL, Drizzle, Zod, Temporal, Lucide, Vitest, Playwright.

**Spec:** [Approved reader design](../specs/2026-12-19-event-detail-actions-design.md)

## Global Constraints

- One date per action. Use Europe/Amsterdam, including exceptions. No calendar action on archived or unscheduled pages.
- Dutch copy, Resonance Split, keyboard and no-JavaScript support. Preserve the flyer, speaker order, historical records and co-organiser URLs.
- This folder has no Git repository. Use disposable external snapshots for review.

## Review Focus

1. A social account is removed or a second organiser added: saved and dated links still correspond to the right name.
2. A malicious scheme or embedded credentials never become an actionable link.
3. Amsterdam clock changes, unspecified times and overnight lessons survive calendar import without an invented end.
4. A moved or cancelled lesson cannot silently export another date, even via an alternate organiser.
5. Narrow screens and changed addresses: readable, correctly encoded and keyboard accessible without JavaScript.

---

### Task 1: Organiser links

**Files:** `src/server/{references,schema,events,public-events}.ts`, `src/catalog/recurrence.ts`, `drizzle/0007_organisation_socials.sql` and metadata, `src/components/EventDetail.astro`, `tests/{references,agenda,migration}.spec.ts`, `README.md`.

**Interfaces:** `SocialLink = { label: string; url: string }`; `socials` is an optional list for publishing and old snapshots. Omitting preserves on PATCH; `[]` clears.

- [ ] Test `organisation socials` with `expect(response.status()).toBe(422)` for unsafe URLs and `await expect(link).toHaveAttribute('href', original)` after editing the reference, including archived and joint listings.
- [ ] `npm run e2e -- -g 'organisation socials'` fails on a valid publication.
- [ ] Validate labels and HTTPS, generate and inspect the two JSONB columns with `npm run db:generate -- --name=organisation_socials`, then `npm run db:test`. Copy links in `linkOrganisers`, `correct` and `listings`; render per organiser and document publishing.
- [ ] Run `npm run e2e -- tests/references.spec.ts tests/migration.spec.ts tests/agenda.spec.ts` (pass); snapshot.

### Task 2: Single-date calendar

**Files:** `src/catalog/{calendar,location}.ts`, `src/pages/[org]/[slug]/[date].ics.ts`, `tests/calendar.test.ts`, `tests/agenda.spec.ts`.

**Interfaces:** `street(item: Details): string`, `location(item: Details): string`, `googleCalendar(item: Details, url: string): string`, `calendarFile(item: Details, url: string, uid: string): string`. Route `GET /<org>/<slug>/YYYY-MM-DD.ics`.

- [ ] Test `calendar` for DST, missing times, Unicode and line breaks, with `expect(file).toContain('DTSTART;VALUE=DATE:20990101')` and `expect(file).not.toContain('RRULE')`. Assert moved date exports its venue on both URLs; `expect(response.status()).toBe(404)` for cancelled, past, stale and withdrawn dates.
- [ ] `npm test -- tests/calendar.test.ts` and `npm run e2e -- -g calendar` fail before implementation.
- [ ] Reuse `bounds` and `byPath` to export exactly one displayed date with canonical link, stable UID, proper iCalendar escaping and no-store response. Use UTC for timed events and local dates for reminders.
- [ ] Repeat focused tests (pass); snapshot.

### Task 3: Practical details and provider choices

**Files:** `src/components/{EventDetail,CalendarAction,EventAddress}.astro`, `src/styles/global.css`, `tests/agenda.spec.ts`, `DESIGN.md`, `PRODUCT.md`, isolated preview launcher.

**Interfaces:** `CalendarAction` takes `lesson: Details`, `path: string`, optional `compact: boolean`; `EventAddress` takes `lesson: Details`. Use Task 2's links.

- [ ] Test `detail actions` with JS disabled: `await expect(headings).toHaveText(['Spreker','Tijd en locatie','Beschrijving','Deelname','Volgende lessen'])`, tab to date-specific controls, verify both map queries, calendar choices and omissions.
- [ ] `npm run e2e -- -g 'detail actions'` fails on the ungrouped reader.
- [ ] Render the approved order with native disclosures, responsive 44px actions and social labels. Update the preview and reader guidance.
- [ ] Apply reviewed migration to development. Verify `npm test`, `npm run check`, `npm run build`, `npm run e2e`, `E2E_BUILT=1 npm run e2e` pass. Inspect rendered phone and desktop layouts, keyboard and touch sizing; snapshot and review the full change.
