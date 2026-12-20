# Calendar Subscriptions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let visitors follow the full upcoming agenda in their own calendar app.

**Architecture:** Reuse the published listing query, recurrence generator and iCalendar serializer. Serve a complete public snapshot through Astro. Use a native popover with progressively enhanced navigation and clipboard support outside the filter form.

**Tech Stack:** Astro 7, TypeScript, Temporal, PostgreSQL, Drizzle, Vitest, Playwright.

**Spec:** [Calendar subscriptions](../specs/2026-12-20-calendar-subscriptions-design.md)

## Global Constraints

- One public, read-only `https://majmoo.nl/agenda.ics` for all cities and languages. No accounts or subscriber storage.
- Include all upcoming one-offs. For series use today in Amsterdam and the next 89 calendar days, retaining ongoing lessons and the existing four-date reader limit.
- Preserve single-date exports. Use the event UUID and original series date, UTC clocks, date-only reminders, free availability and no alarms.
- Use the approved compact menu with a read-only field, 44px copy icon button and manual fallback. Keep the archive unchanged.

## Review Focus

- A lesson near midnight can cross the Dutch window boundary in either direction.
- An ongoing lesson frozen by a correction stays until expiry, even if the series stops.
- A move can cross the horizon and must keep the original UID when it reappears.
- A failed database read must not clear a subscriber's agenda.
- Denied or missing clipboard access must leave a usable URL, including without JavaScript.

---

### Task 1: Serve the subscription

**Files:** `src/catalog/{recurrence,calendar}.ts`, `src/server/public-events.ts`, `src/pages/agenda.ics.ts`, `src/pages/[org]/[slug]/[date].ics.ts`, `tests/{calendar,recurrence}.test.ts`, `tests/{subscription,database-errors}.spec.ts`.

**Interfaces:** `subscriptionOccurrences(series: Series, details: Details, now: Date): Occurrence[]`, `subscriptionEntries(now: Date): Promise<CalendarEntry[]>`, `subscriptionCalendar(entries: CalendarEntry[], site: URL): string`, `calendarUid(slug: string, originalDate?: string): string`. Entries carry the lesson, slug, canonical path, revision and revision timestamp.

- [x] Test 90 daily dates across DST (`expect(dates).toHaveLength(90)`), clock and bare-date boundaries, exceptions, confirmation, breaks and frozen ongoing lessons. Test empty and multilingual feeds, transparency, notes, folding and unknown times. Exercise a distant co-organised event, rescheduling, cancellation, withdrawal and failed reads (`expect(response.status()).toBe(503)`) over HTTP.
- [x] Run `npm test -- tests/recurrence.test.ts tests/calendar.test.ts` and `npm run e2e -- tests/subscription.spec.ts` to confirm missing exports and route.
- [x] Generate a bounded set in source dates, then apply the Dutch display cutoff. Query published rows once, use the primary path, and emit one `VEVENT` per date with `SEQUENCE` from revision. Return `text/calendar; charset=utf-8` with no-store and rely on database error middleware.
- [x] Repeat tests and exercise the outage case on the standalone build. Expect passing calendar, recurrence and HTTP tests.
- [x] Commit the feed and tests: `feat(calendar): publish the full upcoming agenda as an iCalendar subscription`.

### Task 2: Connect the compact menu

**Files:** `src/components/AgendaFilters.tsx`, `src/components/Agenda.astro`, `src/components/CalendarSubscription.astro`, `src/styles/global.css`, `tests/subscription.spec.ts`, `README.md`.

**Interfaces:** `CalendarSubscription` takes `filtered: boolean` and derives the endpoint from `Astro.site`. The button targets `#subscription`. Use native disclosures as the no-script guide.

- [x] Exercise the filtered empty state, 320px and desktop menu, back, Escape, Apple `webcal:` link, keyboard copy (`expect(await navigator.clipboard.readText()).toBe('https://majmoo.nl/agenda.ics')` in the browser), denial, scriptless fallback and absence in the archive.
- [x] Run `npm run e2e -- tests/subscription.spec.ts` and confirm the missing trigger.
- [x] Render the approved Dutch app list, setup steps, manual field and feedback. Preserve the search and scroll position and document the public link and refresh limits.
- [x] Run `npm test`, `npm run check`, `npm run build`, `npm run e2e` and `E2E_BUILT=1 npm run e2e`. Inspect mobile and desktop, parse an HTTP response independently and record any calendar clients unavailable for live testing.
- [x] Commit the controls and verification: `feat(agenda): add a compact calendar subscription menu`.
