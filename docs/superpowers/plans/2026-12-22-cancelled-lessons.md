# Cancelled lessons implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep explicit cancellations visible where visitors expect them, with a working removal action and accurate next dates.

**Architecture:** Preserve cancelled lesson facts beside the recurrence rule in existing JSON. Merge notices with confirmed dates only for the reader. Share that selection across the agenda, detail pages and previews while calendar, archive and publishing logic keep their confirmed dates.

**Tech Stack:** Node 24, Astro 7, TypeScript, Temporal, PostgreSQL, Drizzle, Vitest and Playwright.

**Spec:** [Approved cancelled lessons design](../specs/2026-12-22-cancelled-lessons-design.md)

## Global Constraints

- Use `Geannuleerd` with a transparent outline, no icon, a dimmed row and a struck clock.
- Keep one upcoming row per series, up to three later confirmed dates and the existing Dutch time and expiry rules.
- Use existing request formats, canonical links and UIDs. Keep silent withdrawals private. Leave production and manual WhatsApp posting alone.

## Review Focus

1. A rescheduled lesson cancelled later retains the advertised city and clock.
2. A replacement that ends earlier than a cancelled slot cannot let the old notice return.
3. A public notice cannot reopen a direct flyer, stale download or Google link.
4. A concurrent notice removal has exactly one winner and retires a pending draft.
5. A long right-to-left title keeps the Dutch status readable and the next date actionable at 320px.

---

### Task 1: Remember the cancelled date and select the reader's schedule

**Files:** `src/catalog/recurrence.ts`, `tests/recurrence.test.ts`.

**Interfaces:** Consume `occurrences(series, details, now, false)` for confirmed dates. Add optional `Series.cancellations` snapshots and export `readerSchedule(series: Series, details: Details, now: Date): { dates: Occurrence[]; cancelled: boolean; laterCancelled: Occurrence[] }`. `dates` is the main slot followed by up to three confirmed lessons.

- [ ] Test `reader schedule preserves a cancelled move and reset`: move 6 January to 8 January at 18:30 in Delft, cancel it, then reset it. Assert the displayed date, later notices, exact expiry, language and confirmed-only feed and history.
  ```ts
  expect(result.dates[0]).toMatchObject({ date: '2027-01-08', originalDate: '2027-01-06', startTime: '18:30', city: 'Delft' });
  expect(result.cancelled).toBe(true);
  expect(onDate(series, lesson, '2027-01-08')).toBeUndefined();
  ```
- [ ] Test `replacement wins before expiry filtering`: move another date into a cancelled slot, move it away or cancel it; assert `expect(after.cancelled).toBe(false)` after the replacement expires. Test consecutive and final cancellations, historical bare exceptions, gaps, confirmation, stop, breaks, overnight and date-only boundaries.
- [ ] Run `npm test -- tests/recurrence.test.ts` and see missing `readerSchedule`.
- [ ] Preserve effective facts on cancellation in `editSeries`, clear on reset or replacement and keep older bare exceptions readable. Apply course and confirmation bounds. Resolve a source date's winner before filtering by expiry. Merge notices with the bounded confirmed list; take further notices only from slots two through four.
- [ ] Run `npm test -- tests/recurrence.test.ts tests/channel-drafts.test.ts` and verify all pass.
- [ ] Commit `feat(agenda): preserve cancelled lesson dates for the reader`.

### Task 2: Display notices without reopening attendance or private assets

**Files:** `src/server/events.ts`, `src/server/public-events.ts`, `src/pages/[org]/[slug]/[date].ics.ts`, `src/components/{EventRow,EventDetail,CancellationLabel}.astro`, `src/styles/global.css`, `tests/{publishing,channel-worker,agenda,flyers,subscription}.spec.ts`, `README.md`, `PRODUCT.md`, `DESIGN.md`.

**Interfaces:** Consume task 1. Add `PublicEvent.cancellation?: 'date' | 'series'` and `laterCancelled?: DisplayOccurrence[]`. Keep `agenda`, `byPath` and `bySlug` call sites compatible. Give calendar downloads a confirmed-only lookup `calendarEvent(path: string, now: Date): Promise<PublicEvent | undefined>`.

- [ ] Test `remove a cancellation once` in publishing and retire its pending fake Telegram draft in the worker. Check only a current revision plain withdrawal may clear a cancellation.
  ```ts
  expect(removals.map(r => r.status()).sort()).toEqual([200, 409]);
  expect(await snapshotOf(item.key)).toMatchObject({ state: 'withdrawn', cancelled: false, revision: 3 });
  ```
- [ ] Test `cancelled date stays in place` and `whole series expires once` via filters, aliases, legacy redirect, archive, time boundaries and keyboard navigation. Update existing rollover and cancellation assertions. Check mixed scripts, long titles, no overflow, a transparent outline, clocks and the first confirmed lesson's full attendance.
  ```ts
  await expect(row).toHaveAccessibleName(/Geannuleerd.*Volgende les: 8 januari/);
  await expect(row.locator('time').first()).toHaveCSS('text-decoration-line', 'line-through');
  await expect(page.getByRole('button', { name: /Zet in agenda/ })).toHaveCount(3);
  ```
- [ ] Test stale Google, iCalendar, subscription and flyer GET/HEAD paths: `expect(response.status()).toBe(404)` for individual assets and `expect((await feed(request)).join('')).not.toContain(item.slug)` for whole cancellations. Keep eligible later downloads.
- [ ] Run `npm run e2e -- publishing.spec.ts agenda.spec.ts channel-worker.spec.ts flyers.spec.ts subscription.spec.ts` and confirm failures for visible notices and their removal.
- [ ] Extend the row-locked withdrawal path only for notice removal. Keep conflicts and ordinary withdrawals intact.
- [ ] Select visible rows and facets in `public-events.ts`, sharing projection with aliases. Pin a withdrawn series to its confirmed lesson at `revisedAt`. Keep flyer access published-only and use `calendarEvent` for both calendar actions.
- [ ] Implement the shared label, row hint and dated detail notice. Hide obsolete actions and promotional content. Put later notices above confirmed dates and compare changes with the first confirmed date. Document the appearance and publishing lifecycle.
- [ ] Repeat the targeted Playwright command, verify green and inspect the row and reader from 320 to 1440px.
- [ ] Commit `feat(agenda): show cancellation notices and allow silent removal`.

### Task 3: Shared previews and full verification

**Files:** `src/server/preview.ts`, `src/components/EventDetail.astro`, `tests/preview.test.ts`, `tests/preview.spec.ts`.

**Interfaces:** Consume `PublicEvent.cancellation`. Export `eventTitle(event: PublicEvent): string` for the HTML title and shared metadata. Keep `eventPreview(event: PublicEvent): Preview`.

- [ ] Test `cancellation scopes survive long titles` and `notice image changes and disappears on removal` via primary and alias links.
  ```ts
  expect(preview.cover.kind).toBe('Geannuleerd');
  expect(preview.description).toContain('27 december 2026');
  expect((await request.get(previous.local)).status()).toBe(404);
  ```
- [ ] Run `npm test -- tests/preview.test.ts` and `npm run e2e -- preview.spec.ts`; expect missing cancellation copy.
- [ ] Prefix titles, descriptions and alt with status and date or series scope. Use the existing cover fields and content versioning. Verify ordinary and later-only previews remain unchanged.
- [ ] Run `npm run check`, `npm test`, `npm run build`, `npm run e2e` and `E2E_BUILT=1 npm run e2e`. Require zero errors and review mobile and desktop screenshots and a reduced preview.
- [ ] Commit `feat(previews): identify the cancelled date or series in shared links`. Verify the branch diff and record results in task 0076.
