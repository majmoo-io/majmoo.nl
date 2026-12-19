# Lesson Attendance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give visitors three independent answers about attending a lesson.

**Architecture:** Keep `womenInPerson`, `menInPerson` and `online` as nullable event booleans. Reuse the existing correction and occurrence snapshot pipeline. Render Dutch text and decorative Lucide icons in a definition list.

**Tech Stack:** Astro, TypeScript, Zod, Drizzle/PostgreSQL, Lucide, Vitest and Playwright.

**Spec:** [Deelname](../specs/2026-12-18-lesson-attendance-design.md)

## Global Constraints

- Follow Majmoo.nl's Resonance Split detail reader. Keep Onbekend dim grey, with a question mark.
- Use isolated test resources and record verification in task 0008. This folder has no Git checkout.

## Review Focus

- Existing address without answers: three unknowns, no assumptions.
- Partial corrections preserve `false`; explicit `null` clears only its own answer.
- A moved lesson can override an answer to unknown while inheriting the other two.
- Later edits never change started lessons or give old snapshots new answers.
- All three status words fit at 320px, with meaning independent of colour.

---

### Task 1: Publish and preserve attendance

**Files:** `src/catalog/{event,recurrence}.ts`, `src/server/{schema,events,event-details,public-events}.ts`, `drizzle/0006_event_attendance.sql` and generated metadata, `tests/{migration,publishing}.spec.ts`, `tests/recurrence.test.ts`, `README.md`.

**Interfaces:** `EventInput` and exception fields accept `boolean | null` or omission. `Details` holds optional booleans. Private lookup returns all three nullable values.

- [x] Test migration and publishing: `expect(row).toMatchObject({ womenInPerson: null, menInPerson: false, online: true })` after a partial correction, invalid string → 422. Test moving a lesson, clearing an answer and freezing it on edit.
- [x] Run `npm test -- tests/recurrence.test.ts` and `npm run e2e -- tests/migration.spec.ts tests/publishing.spec.ts` and confirm missing fields fail.
- [x] Add nullable columns, generate and inspect `npm run db:generate -- --name=event_attendance`, wire up inputs, edits, lookups, exceptions and snapshots. Document agent examples.
- [x] Run `npm run db:test` and repeat both focused tests; record passing results.

### Task 2: Display attendance for the actual date

**Files:** `src/components/Attendance.astro`, `src/components/EventDetail.astro`, `tests/agenda.spec.ts`, `PRODUCT.md`, `DESIGN.md`.

**Interfaces:** `Attendance` consumes `Details` from Task 1, with an optional comparison lesson for later dates.

- [x] Test `await expect(answers).toHaveText(['Ja', 'Nee', 'Onbekend'])`, three unknowns, later differences, paused states and dated history. Run `npm run e2e -- tests/agenda.spec.ts` and confirm missing section fails.
- [x] Add the definition list and heading below the location. Use Lucide `CircleCheck`, `CircleX` and `CircleQuestionMark`. Show only changed answers under later dates. Update product/design notes.
- [x] Run `npm test`, `npm run check`, `npm run build`, `npm run e2e`, `E2E_BUILT=1 npm run e2e`. Require passing checks and clean diagnostics.
- [x] Apply `npm run db:migrate`. Verify the isolated preview, mobile and desktop screenshots, status contrast and label alignment; record results in task 0008.
