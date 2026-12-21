# Site-wide pageviews implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the owner pageview totals for every public page in Umami and give visitors a Dutch opt-out.

**Architecture:** After Astro renders a public page, the middleware reports its public path through a bounded, best-effort server request. A first-party cookie stores a browser's objection. A server-rendered form lets visitors change it without scripts.

**Tech Stack:** Astro 7, TypeScript, Node 24 fetch, Vitest, Playwright and existing Resonance Split styles.

**Spec:** [Approved design](../specs/2026-12-21-site-pageviews-design.md)

## Global Constraints

- Count all public HTML pages including `/`, `/afgelopen`, lectures, `/privacy` and future routes. Use the existing property. No visitor headers, identifying data, filters or browser tracker.
- Use synthetic test traffic and intercept every enabled report locally. Keep production off. No database or dependency changes.
- Preserve the agenda, archive, calendar, artwork and social links. Use Dutch copy and accessible 44px targets.

## Review Focus

1. A co-organiser URL must count under the canonical lecture; a dated archive keeps its date.
2. Spoofed forwarded headers on a preview must never enable analytics.
3. Newly added public pages count automatically. Errors, files and private routes stay excluded.
4. A blocked cookie must not produce a false confirmation.
5. A hung or failing collector must not delay the agenda or create unlimited background requests.

### Task 1: Server reporting

**Files:** `tests/pageviews.test.ts`, `src/server/pageviews.ts`, `src/middleware.ts`, `src/env.d.ts`, `src/layouts/Site.astro`.

**Interfaces:** Consume Astro `APIContext`, `Response`, and the approved `Site` path. Expose `reportPageview(context: APIContext, response: Response): void`, `reportingEnabled(request: Request): boolean`, `optOutCookie: string` and optional `App.Locals.pageviewPath: string | false`.

- [ ] Write middleware tests with stubbed fetch. For `/?q=test#hash`, `/afgelopen?stad=Test`, an alias, a dated archive, `/privacy` and `/nieuw`, assert `expect(paths).toEqual(['/', '/afgelopen', '/org/les', '/org/les/2026-01-02', '/privacy', '/nieuw'])`. Compare exact payloads and headers. Assert `expect(send).not.toHaveBeenCalled()` for disabled, preview (even with forwarded host), opted-out, private, bot, preview crawler, prefetch, API, asset, error, redirect, non-GET and non-HTML requests. Simulate rejection, timeout and saturation.
- [ ] Run `npm test -- tests/pageviews.test.ts`; confirm missing reporting or unexpected data.
- [ ] Implement the interfaces above. Require explicit `UMAMI_ENABLED=true`, production `SITE_ORIGIN` and canonical Host. Use the shared layout's path override, otherwise the public route. Strip query and fragment. Remove the browser script. POST a fresh `event` containing `website`, `hostname` and `url` to `https://gateway.umami.is/api/send`, with fixed server User-Agent, no redirects, 2s timeout, at most 16 concurrent sends. Release each slot after closing the response.
- [ ] Rerun the same tests and `npm run check`; expect all green. Commit the server implementation and tests.

### Task 2: Privacy page and preference

**Files:** `tests/privacy.spec.ts`, `tests/agenda.spec.ts`, `tests/shell.spec.ts`, `src/pages/privacy.astro`, `src/components/Agenda.astro`, `src/layouts/Site.astro`, `src/styles/global.css`.

**Interfaces:** Use `reportingEnabled`, `optOutCookie` and `Site` with a footer by default. POST `/privacy` with choice `uit` or `aan`, followed by a 303 to the same page. Read back the cookie to confirm the requested choice.

- [ ] Test one `Privacy` link on each agenda and detail, focus order, no-script use, state across requests, opt-in reversal and blocked cookies. Assert `await expect(page.getByRole('button', { name: 'Niet meer meetellen' })).toBeVisible()` and after submission `await expect(page.getByRole('button', { name: 'Weer meetellen' })).toBeVisible()`. Verify blocked persistence displays a retry message and a cross-origin submission cannot change state.
- [ ] Run `npm run e2e -- tests/privacy.spec.ts`; expect missing links and form.
- [ ] Implement the Dutch privacy reader, disabled state, same-origin POST, no-store responses, visible feedback and links from the spec. Set a host-only HTTP-only `SameSite=Lax` preference at `/` for 31536000 seconds, secure in production. Delete it on reversal. Keep the existing agenda and lecture keyboard order except for the new link.
- [ ] Rerun focused Playwright tests and inspect desktop and mobile layouts. Commit the page and tests.

### Task 3: End-to-end verification and handoff

**Files:** `tests/pageviews.spec.ts`, `README.md`, `DESIGN.md`, decisions 0012 and 0014, task 0061.

**Interfaces:** Use the built Node server with the isolated test configuration. Intercept fetch in the child process before app import; use synthetic production Host on loopback.

- [ ] Check the actual report sequence for agenda, search, archive, lecture aliases, `/privacy`, opt-out, reload and opt-in. Assert `expect(reports.map(r => r.payload.url)).toEqual(expectedPaths)` and `expect(JSON.stringify(reports)).not.toContain('synthetic-search')`. Confirm no Umami browser traffic. Resolve any discrepancy.
- [ ] Run `npm test`, `npm run check`, `npm run build`, `E2E_BUILT=1 npm run e2e` using isolated services. Verify 320, 390, 768, 1024 and 1440px widths. Check regressions and review the branch diff.
- [ ] Record the accepted design, reporting limitations and activation prerequisites: operator, contact, retention, lawful basis, processor terms and restricted network access to the gateway. Commit the docs. Remove disposable services and leave the changes local.
