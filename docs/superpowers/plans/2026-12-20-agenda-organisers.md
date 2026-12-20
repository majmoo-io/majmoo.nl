# Agenda organisers implementation plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan. Track progress in the project task record.

**Goal:** Publish an opt-in organiser label in homepage rows and enable it for four conference listings.

**Architecture:** Add one event-level boolean and use the existing organiser snapshot in the public query. Render the optional organiser and location in the existing `EventRow` metadata.

**Tech stack:** Astro, Zod, Drizzle, PostgreSQL, Playwright.

**Spec:** [Organisers on the homepage agenda](../specs/2026-12-20-agenda-organisers-design.md).

## Constraints and review

- The setting is off on old or omitted records and retained on unrelated edits. Test enabling, preserving and clearing it through the API.
- Publish with and without a linked organiser. Verify existing location and speaker rendering and that a missing or identical location adds no dash or duplicate name.
- Scope the change to the upcoming homepage route. Test an opted-in series without creating a separate setting for its dates.

## Implementation

- [ ] Add a Playwright regression to `tests/agenda.spec.ts` using the regular private API and assert the resulting homepage rows. Run it before writing product code.
- [ ] Add `showOrganiser: boolean` to `src/server/schema.ts` and generate a non-null default-false migration. Carry the optional field through `src/catalog/event.ts`, `src/server/events.ts`, and `src/server/public-events.ts`.
- [ ] Pass the existing agenda period to `src/components/EventRow.astro` via `src/components/Agenda.astro`. Render the primary organiser when enabled. Document the publishing option in `README.md`.
- [ ] Migrate the local test database and re-run the regression, existing tests, Astro check and production build. Check the rendered homepage on narrow and desktop viewports.
- [ ] For live rollout, publish the tested application image, apply the matching migration and update the pinned Qurtuba image. Enable the option on the four known listings through revision-checked API calls and verify their homepage rows.
