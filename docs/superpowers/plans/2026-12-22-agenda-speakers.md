# Compact agenda speakers implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep all teachers visible and easy to scan in upcoming and archived rows.

**Architecture:** Render each speaker as a whole item in the shared Astro row. Use a wrapping flex layout below the title and CSS dots in the gaps. Preserve the link's accessible name.

**Tech Stack:** Astro, CSS, Playwright.

**Spec:** [Compact speaker names](../specs/2026-12-22-agenda-speakers-design.md)

## Global Constraints

- Keep supplied order, spelling, bidirectional isolation and the single row link.
- No new dependencies, client script, data, search or reader changes.

## Review Focus

1. A fitting name moves intact to a new line without a leading dot.
2. Names wider than a 320px phone column wrap without clipping.
3. Arabic and untitled names retain their direction and first word.
4. A single speaker needs no dot; zero speakers need no space.
5. Cancelled rows stay subdued and keyboard accessible.

---

### Task 1: Compact speaker line

**Files:** `tests/agenda.spec.ts`, `src/components/EventRow.astro`, `src/styles/global.css`, `DESIGN.md`.

**Interfaces:** Keep `EventRow` props `{ event: PublicEvent; past: boolean }` and the existing `event.speakers` array.

- [ ] **1. Add browser coverage** for `compact speakers` using ordered fixtures on `/` and `/afgelopen`. Check `await expect(row.locator('.speakers bdi')).toHaveText(names)`, `expect(lines).toBe(2)` at 1440px and `expect(lines).toBe(4)` at 375px. Check mixed scripts, an oversized name, single, absent and cancelled speakers, and Enter navigation. Preserve the existing `Zahra, Ali` assertion.
- [ ] **2. Run** `npm run e2e -- tests/agenda.spec.ts -g 'compact speakers'` against isolated test services. Confirm failure on current rendering.
- [ ] **3. Implement** the shared paragraph. Style only leading Sheikh/Ustadh, use 14px names (13px on phones) and 4px dots. Account for the arrow and gap at each breakpoint. Record the rule in `DESIGN.md`.
- [ ] **4. Verify** `npm run e2e -- tests/agenda.spec.ts`, `npm test`, `npm run check`, `npm run build` and standalone agenda tests. Inspect the rendered rows at 320, 375, 1024 and 1440px, including wrapped lines and cancellation contrast.
- [ ] **5. Commit** the tested row, design rule and regression coverage as `feat(agenda): keep speaker names together in compact rows`.
