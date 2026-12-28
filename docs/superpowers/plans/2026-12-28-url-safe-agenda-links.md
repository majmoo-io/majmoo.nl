# URL-safe agenda links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every public event and organiser address uses only `a-z`, `0-9` and hyphens, and existing addresses that do not comply move to a clean address with the old one redirecting.

**Architecture:** One new migration `drizzle/0016_url_safe_paths.sql` replaces the SQL function `event_path_segment` (used by `next_event_path`, `next_organisation_slug` and `reservePaths`) and re-addresses the non-compliant rows in `organisations` and `event_paths`. Old paths stay in `event_paths` with `position = null`, which the existing route `src/pages/[org]/[slug]/[...date].astro` already redirects to the canonical path.

**Tech Stack:** PostgreSQL, drizzle migrations, Playwright specs (`tests/*.spec.ts`), Astro.

**Spec:** `tasks/in-progress/0082-url-safe-agenda-links.md` (section "Design (approved 2026-12-28)")

## Global Constraints

- Public addresses match `^/[a-z0-9-]+/[a-z0-9-]+$` (event) and organiser slugs match `^[a-z0-9-]+$`.
- Existing safe addresses never change. Addresses of withdrawn events stay reserved.
- No dependence on the database locale or extensions (`unaccent` is not installed).
- Empty result falls back to `activiteit` (event) or `organisatie` (organiser). Reserved organiser names `agenda`, `afgelopen`, `api`, `brand`, `flyers` keep the `-organisatie` suffix.
- Comments and user-visible text: Dutch for users, English for code, no em dashes.

## Review Focus

- Arabic-only title: path becomes `activiteit` plus the date or number, never empty, never a UUID.
- Turkish dotless `ı` and `İ`, plus `ʿ`, `’`, `ß`, `ø`, `ł`: produce readable ASCII, not dropped words.
- A re-addressed path collides with an existing path: gets `-2`, `-3`, not an error.
- Old dated occurrence links (`/<old>/<slug>/2026-12-21`) and `/og/<old>/<slug>.jpg` after the move.
- Events with two organisers: both active positions move, order is preserved.

---

### Task 1: ASCII-only `event_path_segment` and re-addressing migration

**Files:**
- Create: `drizzle/0016_url_safe_paths.sql`
- Modify: `drizzle/meta/_journal.json` (add `idx` 16, tag `0016_url_safe_paths`, same shape as the entry for 0015)
- Modify: `tests/migration.spec.ts`

**Interfaces:**
- Produces: SQL `event_path_segment(value text) RETURNS text` (IMMUTABLE STRICT) returning only `[a-z0-9-]`, max 100 chars, no leading or trailing hyphen. Same name and signature as today, so no other code changes.

- [ ] **Step 1: Write the failing test**

In `tests/migration.spec.ts`, extend the populated branch. After the `0015_` file has run, insert one organisation `('Dr. Mesut Süzen Hocamızın Dersleri')` with slug `dr-mesut-suzen-hocamızın-dersleri`, one published event under `/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib` (position 0) plus its dated sibling title, one event under `/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jamaʿah`, and one safe event `/dawahnl/de-6-fundamenten`. Because the loop applies every file, restructure it so these inserts run when `file.startsWith('0015_')` and the assertions run after the loop. Assertions:

```ts
expect(await db`select event_path_segment('Dalil ı İstanbul ʿAmr ß Øl Łódź الدرس') as v`)
  .toEqual([{ v: 'dalil-i-istanbul-amr-ss-ol-lodz' }]);
expect(await db`select event_path_segment('الدرس') as v`).toEqual([{ v: '' }]);
// organiser and event re-addressed, old paths kept as history
expect(await db`select slug from organisations where name like 'Dr. Mesut%'`)
  .toEqual([{ slug: 'dr-mesut-suzen-hocamizin-dersleri' }]);
expect(await db`select path, position from event_paths order by path`).toEqual(expect.arrayContaining([
  { path: '/dr-mesut-suzen-hocamizin-dersleri/dalil-al-talib', position: 0 },
  { path: '/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib', position: null },
  { path: '/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jama-ah', position: 0 },
  { path: '/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jamaʿah', position: null },
  { path: '/dawahnl/de-6-fundamenten', position: 0 },
]));
expect(await db`select count(*)::int as n from event_paths where position is not null and path !~ '^/[a-z0-9-]+/[a-z0-9-]+$'`)
  .toEqual([{ n: 0 }]);
```

Add a case where the cleaned path already exists (a second event already at `/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jama-ah`): the moved event gets `...-jama-ah-2`.

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx playwright test tests/migration.spec.ts`
Expected: FAIL (old function keeps `ı`, no 0016 file).

- [ ] **Step 3: Write `drizzle/0016_url_safe_paths.sql`**

1. `CREATE OR REPLACE FUNCTION event_path_segment(value text)`: normalize NFD, strip combining marks `U&'[\0300-\036f]'`, `lower(...)`, then `translate`/`replace` for `ı→i`, `ß→ss`, `ø→o`, `ł→l`, `đ→d`, `æ→ae`, `œ→oe`, then `regexp_replace(..., '[^a-z0-9]+', '-', 'g')`, `left(..., 100)`, `trim(both '-')`. The regex must be explicit ASCII, not `[:alnum:]`.
2. A `DO $$` block: for each `organisations` row with `slug !~ '^[a-z0-9-]+$'`, set `slug` to `next_organisation_slug(name)`. Remember the old to new slug pair.
3. In the same block, for each `event_paths` row with `position is not null` and path not matching `^/[a-z0-9-]+/[a-z0-9-]+$`, in order of `event_key, position`: build the new path from the old two segments (first segment: the organiser's new slug if it changed, else `event_path_segment` of it; second: `event_path_segment` of the old second segment, falling back to `activiteit` plus the event date when empty). Append `-2`, `-3`, and so on while the path exists in `event_paths`. Set the old row's `position` to null first (the table is unique on `(event_key, position)`), then insert the new row with the old position.
4. Do not touch rows with `position is null`.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npx playwright test tests/migration.spec.ts`
Expected: PASS for both populated and empty runs.

- [ ] **Step 5: Commit**

```bash
git add drizzle tests/migration.spec.ts
git commit -m "feat(links): make agenda addresses URL-safe and move existing ones"
```

---

### Task 2: New addresses are ASCII, old ones redirect

**Files:**
- Modify: `tests/publishing.spec.ts:339-349` (the readable-paths test)
- Modify: `tests/preview.spec.ts:47-56` (the Arabic cover test)

**Interfaces:**
- Consumes: `event_path_segment` from Task 1 (through `reservePaths` in `src/server/event-paths.ts`, no code change expected).

- [ ] **Step 1: Update the tests so they fail first**

`tests/publishing.spec.ts`: rename the test to "readable paths are ASCII, support accents, reserved names and UUID-shaped titles". With title `Één / les: درس! ${id}` expect the path `/${org.slug}/een-les-${id}`. Add a case: title `Dalil ı İstanbul ʿAmr` gives `/agenda/dalil-i-istanbul-amr`; title `الدرس الأول` gives `/agenda/activiteit` (or `activiteit-<date>` when taken).

`tests/preview.spec.ts`: rename to "Arabic titles keep a clean address and their own dated cover". Keep the assertions on `og:image:alt` containing `الدرس الأول`, but assert `new URL(event.url).pathname` matches `^/agenda/activiteit` and contains no `%`.

Add to the publishing spec a redirect test: create an event, then simulate the old path by `insert into event_paths (path, event_key, position) values ('/agenda/oud-ʿpad', key, null)` through the helper the specs already use for database access (see `snapshotOf` in the same file). Expect `GET /agenda/oud-%CA%BFpad` to return 302 with `Location` equal to the canonical path, the dated variant `/agenda/oud-%CA%BFpad/<date>` to resolve, and `/og/agenda/oud-%CA%BFpad.jpg` to return an image.

- [ ] **Step 2: Run them and confirm the first two fail**

Run: `npx playwright test tests/publishing.spec.ts tests/preview.spec.ts -g "readable paths|Arabic|historical"`
Expected: the path and cover tests FAIL on the old expectations until the migration is applied to the test database (`npm run db:test`), then PASS. The redirect test documents existing behaviour and should pass.

- [ ] **Step 3: Apply the migration to the test database**

Run: `npm run db:test`

- [ ] **Step 4: Run the full suite**

Run: `npm test && npx playwright test && npm run check`
Expected: all PASS. If the dated old-path or `/og` case fails, fix `byPath` or `src/pages/og/[...path].jpg.ts` so a historical path resolves, and keep that fix in this task.

- [ ] **Step 5: Commit**

```bash
git add tests src
git commit -m "test(links): cover ASCII addresses and redirects from old ones"
```

---

### Task 3: Documentation, decision and rollout

**Files:**
- Modify: `README.md` (section on addresses and the publishing API `url`)
- Create: `decisions/accepted/0016-url-safe-agenda-links.md` (use the next free number across `decisions/**`; copy `decisions/TEMPLATE.md`; header `Supersedes: 0004` for the Arabic part only, and add `Extended by` to 0004)
- Modify: `tasks/in-progress/0082-url-safe-agenda-links.md` (tick items, move through `in-progress` to `done`)

- [ ] **Step 1: Write the README note**: addresses contain only `a-z`, `0-9` and hyphens; non-Latin letters are dropped; an address is permanent after creation; to get a clean address, give the first title in Latin letters and set the full title by correction afterwards.
- [ ] **Step 2: Write the decision** with context (WhatsApp preview and raw non-ASCII links), decision, alternatives (percent-encoding only, transliterating Arabic, leaving old links), consequences (old links redirect, unreadable Arabic-only titles fall back to `activiteit`).
- [ ] **Step 3: Production rollout**: take a database backup, run `npm run db:migrate` through the normal deploy, then verify live: the three previous non-safe addresses redirect (302) to the new ones, the new addresses return 200 with `og:url` and `og:image` in plain ASCII, `agenda.ics` still has 62 UIDs with unchanged UIDs, the homepage links use the new addresses.
- [ ] **Step 4: Ask the user to re-share the Dalil al-Talib link** and watch whether the preview image holds.
- [ ] **Step 5: Commit**

```bash
git add README.md decisions tasks
git commit -m "docs(links): record URL-safe agenda addresses"
```
