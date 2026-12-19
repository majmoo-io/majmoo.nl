# Livestream Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give visitors direct links to the expected streams of a lesson, editable at any time.

**Architecture:** Store an ordered JSONB list on events, with overrides and history in the existing series JSON. Use a link-only dated correction within the current revision guard. Render effective destinations in the shared attendance component.

**Tech Stack:** Node 24, Astro, TypeScript, Lucide, PostgreSQL, Drizzle, Zod, Vitest, Playwright.

**Spec:** [Approved design](../specs/2026-12-19-livestream-links-design.md)

## Global Constraints

- Layout A · Directe links, Dutch copy, 44px targets, no JavaScript required.
- Links only for `online: true`. No time lock on links. Preserve attendance, language, revision and withdrawal rules.
- Keep stable artwork, agenda rows, event URLs, calendar exports and all preceding uncommitted changes. Leave work unstaged.

## Review Focus

1. Duplicate normalized URLs or credential-bearing URLs must fail even inside an exception.
2. Turning online off then on must not revive stale links.
3. Editing a moved archived lesson by actual source date must preserve its snapshot and neighbouring dates.
4. An ended, paused or stopped series still allows corrections to real dates, never missed or cancelled ones.
5. Same platform, different URL must be discoverable. Long labels cannot squeeze attendance answers on phones.

---

### Task 1: Publish streams and correct individual dates

**Files:** Create `src/catalog/links.ts`, `drizzle/0011_livestreams.sql` and snapshot. Modify `drizzle/meta/_journal.json`, `src/catalog/{event,recurrence}.ts`, `src/server/{references,schema,event-details,events,public-events}.ts`, `README.md`. Test `tests/{recurrence.test,publishing.spec,migration.spec}.ts`.

**Interfaces:** Export `labelledLink`, `livestreams` and `type LabelledLink = {label: string; url: string}` from `links.ts`. `Details.livestreams?: LabelledLink[]`. In `recurrence.ts`, `setLessonLivestreams(series: Series, details: Details, date: string, links: LabelledLink[], now: Date): Series`. Private `changes: {lessonDate, livestreams}` targets one series date. A dated lookup returns `lessonLivestreams` alongside the `livestreams` default.

- [x] Test “livestreams require online, normalize HTTPS links and reject duplicates”: `expect(parsed.livestreams).toEqual([{label:'Mixlr',url:'https://mixlr.com/'}])`. Assert 422 on invalid entries, mixed dated edits, stale revision 409, retry identity, omission, and `expect(row.livestreams).toEqual([])` on migration, clearing and re-enabling.
- [x] Test “livestreams follow the actual lesson”: use a fixed clock, move `2027-01-06` to `2027-01-07`, override, clear, suppress and reset future dates. Correct in progress and after ending, pausing and stopping. Assert `expect(corrected).toEqual({...original, livestreams: replacement})`, unchanged other dates and rejected nonexistent targets. Test lookup and corrections via HTTP for one-offs and series.
- [x] Run `npm test -- tests/recurrence.test.ts` and `npm run e2e -- tests/publishing.spec.ts tests/migration.spec.ts` to observe missing field and correction failures.
- [x] Extract the existing HTTPS/label schema for both socials and streams. Validate ordered unique destinations and effective online eligibility in event and series validation. Suppress inherited streams for offline dates. Preserve explicit `[]` versus omission.
- [x] Add JSONB `events.livestreams` with non-null default `[]`. Run `npm run db:generate -- --name livestreams`, inspect the single-column change and apply `npm run db:test`. Map publication, normal corrections, lookups and reader projections.
- [x] Implement the link-only correction under `reviseEvent`. Resolve via `onDate`, preserve existing future exceptions by original identity and patch started snapshots without reopening the series or advancing its policy. Keep default edits separate. Document both forms of PATCH and dated GET.
- [x] Re-run the task tests; expect all green. Check the diff against the prior checkout.

### Task 2: Show direct links for the right date

**Files:** Modify `src/components/Attendance.astro`, `src/catalog/links.ts`, `tests/agenda.spec.ts`, `DESIGN.md`, `PRODUCT.md`.

**Interfaces:** Consume task 1's `Details.livestreams` for `lesson` and `comparedWith`; `sameLivestreams(a?: LabelledLink[], b?: LabelledLink[]): boolean` compares ordered labels and URLs, treating absent as empty.

- [x] Test “livestream links work without JavaScript”: `await expect(links).toHaveText(['YouTube','Telegram','Mixlr'])`. Check exact hrefs, tab focus, long names at 320px, online-only and hybrid details, absent links, archived corrections and no links on status pages.
- [x] Test “later livestreams only show differences”: `await expect(later.getByText('Link nog niet bekend')).toHaveCount(1)`; verify the new URL with the same label, hidden unchanged rows and offline answers.
- [x] Run `npm run e2e -- tests/agenda.spec.ts --grep livestream`; expect missing links.
- [x] Extend the online row and difference check. Add underlined mint anchors with `<bdi>` labels and decorative Lucide `ArrowUpRight`. Align next to Ja when possible, wrap below on phones with inline-size containment. Document the reader behaviour.
- [x] Run targeted reader tests and inspect the built layout at 320, 390, 768, 1024 and 1440px. Check touch targets, alignment, keyboard and artwork.
- [x] Verify `npm run db:migrate`, `npx tsc --noEmit`, `npm run check`, `npm test`, `npm run build`, `E2E_BUILT=1 npm run e2e` and `git diff --check`. Resolve review findings and close [task 0025](../../../tasks/done/0025-livestream-links.md) with evidence.
- [x] Review follow-up: reject malformed and invisible labels and distinguish repeated platform links by the displayed Dutch date for screen readers.
