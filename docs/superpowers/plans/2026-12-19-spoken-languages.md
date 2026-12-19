# Voertaal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish, show and filter one or more spoken languages for each actual lesson.

**Architecture:** Keep ordered codes on events, with exceptions and frozen values in existing series JSON. Derive Dutch names on the server and use the existing GET form and reader.

**Tech Stack:** Node 24, Astro, React, shadcn/ui, Lucide, Intl, Zod, Drizzle, PostgreSQL, Vitest, Playwright.

**Spec:** [Approved design](../specs/2026-12-19-spoken-languages-design.md)

## Global Constraints

- Layout A, Dutch copy, unchanged illustration, existing URLs, free-text search and calendar exports.
- No new dependency or collection. Omitted on creation means unknown; omitted on correction keeps the value; `null` clears it.
- Keep the working changes from task 0023 intact. Leave changes unstaged for the owner.

## Review Focus

1. `nl` plus `NLD` is a duplicate, and an alias like `prs` must survive a correction.
2. A started one-off can resubmit the same ordered list but cannot change it.
3. Old snapshots without languages must stay unknown after a template edit.
4. Later languages cannot promote a series. A selection with no matches survives period changes.
5. Long language names must wrap at 320px and both controls must work without JavaScript.

---

### Task 1: Publish and preserve languages

**Files:** `src/catalog/{languages,event,recurrence}.ts`, `src/server/{schema,events,event-details,public-events}.ts`, `drizzle/0009_spoken_languages.sql`, `drizzle/meta/`, `tests/{recurrence.test,publishing.spec,migration.spec}.ts`, `README.md`.

**Interfaces:** `spokenLanguages` nullish Zod list, `languageCode(value: string): string | undefined`, `sameLanguages(a?: string[] | null, b?: string[] | null): boolean`, `Details.spokenLanguages?: string[]`.

- [x] Test normalization (`expect(parsed.spokenLanguages).toEqual(['nl','ar','prs'])`), 422 on invalid/duplicate lists, retry, revision, null, identical and changed started lists, and per-date replacement, reset, inheritance and history. Expect migrated rows to have `spoken_languages: null`.
- [x] Run `npm test` and `npm run e2e -- tests/publishing.spec.ts tests/migration.spec.ts` to observe missing field failures.
- [x] Add shared 2/3-letter canonicalization, Dutch Intl recognition and ordered equality, wire into event and exception schemas and effective occurrences. Expect `npm test` green.
- [x] Add nullable PostgreSQL `text[]`, generate migration via `npm run db:generate -- --name spoken_languages`, inspect and apply `npm run db:test`. Map writes, lookup, correction, guard and both projections. Document the publishing contract.
- [x] Run `npm run e2e -- tests/publishing.spec.ts tests/migration.spec.ts`; expect green.
- [x] Follow-up from review: apply migration `0010` for previously started one-offs and verify multiple corrections preserve attendance and languages.

### Task 2: Filter and read the actual lesson

**Files:** `src/server/public-events.ts`, `src/catalog/languages.ts`, `src/lib/agenda-path.ts`, `src/components/{Agenda.astro,AgendaFilters.tsx,EventRow.astro,EventDetail.astro}`, `src/styles/global.css`, `tests/agenda.spec.ts`, `DESIGN.md`, `PRODUCT.md`.

**Interfaces:** Consume task 1 codes and equality; extend `agenda()` with language choices and pass them to `AgendaFilters`. Format with `languageName(code: string): string`, `languageList(codes?: string[]): string` and `languageLabel(codes?: string[]): string`.

- [x] Test bilingual matches, combined filters and archive/reset, no-script submission, accessible label and heading order, unknown and paused states, long lists, changed following dates and dated history. Assert `expect(rows).toHaveCount(0)` for a language only spoken later.
- [x] Run `npm run e2e -- tests/agenda.spec.ts --grep 'language|voertaal'`; expect missing filter and copy failures.
- [x] Collect available languages before filtering, using the next actual date or individual archive dates for series. Add `taal` to period links, GET form, progressive submission and reset.
- [x] Implement layout A with Lucide Languages, full names, singular/plural sections and only changed later values. Align responsive styles and product/design notes.
- [x] Run `npm run e2e -- tests/agenda.spec.ts`; expect green. Inspect layouts at 320, 390, 768, 1024 and 1440px with keyboard, long names and stable artwork.
- [x] Verify `npm run db:migrate`, `npx tsc --noEmit`, `npm run check`, `npm test`, `npm run build`, `E2E_BUILT=1 npm run e2e`, and `git diff --check`. Expect success. Review the feature diff and close [task 0024](../../../tasks/done/0024-spoken-languages.md) with evidence.
