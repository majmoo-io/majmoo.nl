# Majmoo.nl social links implementation plan

> **For agentic workers:** Use `superpowers:executing-plans`. Track each step in task 0058.

**Goal:** Let visitors follow Majmoo.nl from below the artwork in either agenda period.

**Architecture:** Render a single Astro navigation component after `.landscape` in the shared `Agenda.astro`. Keep the ordered list of confirmed destinations and local SVG imports in that component.

**Tech Stack:** Astro 7, CSS, Playwright on Node 24.

**Spec:** [Majmoo.nl: Volg ons](../specs/2026-12-21-majmoo-social-links-design.md).

## Global Constraints

Use **Volg ons**, X, Instagram and the WhatsApp channel in the specified order. Omit TikTok. Use 44px targets, visible focus, ordinary links and local icons. Keep organiser links and calendar controls independent.

## Review Focus

- Both periods and empty search results show the same three destinations without JavaScript.
- The case-sensitive channel ID and profile paths match the supplied URLs exactly.
- Tab reaches each link between the wordmark and **Abonneren**.
- At 320px the row fits below the artwork with full-size targets.
- On a short desktop all three links are reachable by scrolling.

### Task 1: Add the follow row

**Files:** Create `src/components/SocialLinks.astro` and `src/icons/{x,instagram,whatsapp}.svg`. Modify `src/components/Agenda.astro`, `src/styles/global.css`, `tests/shell.spec.ts`, `tests/agenda.spec.ts`, `DESIGN.md` and `THIRD_PARTY_NOTICES.md`.

**Interfaces:** `<SocialLinks />` takes no props. It renders a `Volg Majmoo.nl` navigation landmark only when the list contains confirmed URLs.

- [ ] In `tests/shell.spec.ts` test the links without scripts on `/?q=…` and `/afgelopen`. Check `await expect(links).toHaveCount(3)` and each `await expect(links.nth(i)).toHaveAttribute('href', url)` against the spec. At 320 × 568 and 1280 × 600 check placement, target dimensions and `await expect(nav).toBeInViewport({ ratio: 1 })` after scrolling.
- [ ] In `tests/agenda.spec.ts` extend `browse by period, search and city` with `await expect(page.getByRole('link', { name, exact: true })).toBeFocused()` for each Dutch link name after pressing Tab. Match the wordmark exactly.
- [ ] Run `npm run e2e -- tests/shell.spec.ts tests/agenda.spec.ts -g 'Volg ons|browse by period'`. Confirm failures for missing links.
- [ ] Render the three links with decorative SVGs from Simple Icons 13.21.0. Match the preview's label, rule, icon spacing and mint interaction states. Keep the cover scrollable when it exceeds the desktop height. Record the layout and icon source.
- [ ] Repeat the focused command, then `npm test`, `npm run check`, `npm run build` and `E2E_BUILT=1 npm run e2e`. Expect all checks to pass. Inspect desktop and mobile renders and check a detail page.
- [ ] Review the scoped diff and commit as `feat(agenda): add Majmoo.nl follow links below the artwork`.
