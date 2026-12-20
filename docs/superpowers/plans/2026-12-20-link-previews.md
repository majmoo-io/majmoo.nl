# Link Previews Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give pasted agenda, archive and published event links accurate, recognisable previews.

**Architecture:** Project each page to one small preview model shared by the HTML head and the image route. Check `byPath` and content version before returning an event image. Draw the existing artwork and measured type on the server.

**Tech Stack:** Astro, Node 24, TypeScript, @napi-rs/canvas, Vitest, Playwright.

**Spec:** [Link previews](../specs/2026-12-20-link-previews-design.md)

## Global Constraints

- Use Majmoo.nl, Dutch dates and times, 1200 × 630 JPEG and the archived landscape layout.
- Use only public page data. No changes to publishing, storage, flyer URLs or filter behaviour.

## Review Focus

- A correction or withdrawal invalidates cached event artwork.
- A series without a next date must not expose the original schedule.
- A date without a start time must not show midnight.
- Mixed scripts and long words must leave the date readable.
- A co-organiser or dated link must identify the same occurrence as the page.

---

### Task 1: Published preview content and renderer

**Files:** `src/server/preview.ts`, `src/server/preview-image.ts`, `tests/preview.test.ts`, package and font assets, `THIRD_PARTY_NOTICES.md`.

**Interfaces:** `eventPreview(event: PublicEvent): Preview`, `agendaPreview(past: boolean): Preview`, `renderPreview(preview: Preview): Promise<Buffer>`. Preview holds title, description, alt, cover lines and versioned image path.

- [ ] Add failing tests for `expect(preview.description).toContain('18:20')`, date-only and paused series, changed version, distinct lists and measured long/Arabic text. Run `npm test -- tests/preview.test.ts`.
- [ ] Derive facts from `display`, `formatDay`, `onlineOnly` and `message`. Use the canonical path and a short digest of the displayed content and layout version.
- [ ] Draw the landscape cover with local fonts, bounded line breaking and reserved date space. Verify `expect([image.width, image.height]).toEqual([1200, 630])`, JPEG decoding and inspect actual small renders.
- [ ] Run `npm test` and commit the tested renderer.

### Task 2: Public metadata and image responses

**Files:** `src/layouts/Site.astro`, `src/components/{Agenda,EventDetail}.astro`, `src/pages/og/[...path].jpg.ts`, `tests/preview.spec.ts`, `scripts/smoke-container.sh`.

**Interfaces:** Consume the Task 1 functions; serve `GET /og/<canonical path>.jpg?v=<version>` with distinct `agenda` and `afgelopen` list paths.

- [ ] Exercise the three page types with scripts disabled, a second organiser, a dated lesson, a correction and a withdrawal. Assert `expect(image.status()).toBe(200)`, `expect(updated).not.toBe(original)` and `expect(withdrawn.status()).toBe(404)`. Confirm the existing head lacks the tags.
- [ ] Emit the canonical and absolute preview fields in `Site`. Resolve the matching public model and version in the image endpoint before any bounded cache lookup. Return `image/jpeg` or a non-cacheable 404.
- [ ] Add a production container request for the agenda image. Run `npm run check`, `npm test`, `npm run build`, and `E2E_BUILT=1 npm run e2e`. Check the image dimensions, alt text and information hierarchy at phone width.
- [ ] Commit, check both CI container smoke tests, promote the tested image through signed Flux, verify public URLs without JavaScript and close the task with evidence.
