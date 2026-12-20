# Majmoo.nl Agenda Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A publishing agent can publish, correct and withdraw a lesson or lecture, and visitors can immediately find its public details and original flyer on Majmoo.nl.

**Architecture:** One server-rendered Astro application owns the public routes and private HTTP endpoints. PostgreSQL holds the catalog, revisions and event-specific snapshots. Private object storage holds the original files; the application checks the current listing before serving them.

**Tech Stack:** TypeScript, Astro, React, shadcn/ui, Tailwind CSS, Zod, Drizzle, PostgreSQL, S3-compatible storage, Vitest and Playwright.

**Spec:** [Approved first-release design](../specs/2026-12-17-majmoo-agenda-design.md) · [Resonance Split archive](../../design/resonance-split/README.md)

## Global Constraints

- Use **Majmoo.nl** in the wordmark, page titles, accessible names and branded graphics. Use `majmoo.nl` for the domain.
- Use Dutch interface copy, keeping submitted event titles and descriptions as written. Display and classify dates in `Europe/Amsterdam`.
- Use Manrope and the small mint rosette. Use dark background `#101210`, primary text `#EEF1EB`, supporting text `#A3A8A2`, dividers `#343934`, and mint `#BEF4C9` for times and the selected period.
- Only `/` and `/agenda/<slug>` are public pages. Keep the agenda a single vertical list. Keep organiser-supplied flyers in their original form.
- One scheduled occurrence per listing. Valid submissions publish immediately. No approval queue, restoration, dashboard, visitor accounts, directories, recurrence engine or automated discovery/parsing.
- [Generated share images](../../../tasks/in-progress/0002-event-link-previews.md) are a follow-up. Hosting and the production adapter remain open.

## Review Focus

1. A date-only event on a 23-hour Amsterdam day expires at local midnight, without a fabricated start time (Task 2).
2. Two speakers share an alias: return both with stable IDs so the agent can leave the link undecided (Task 3).
3. Simultaneous creates with the same key produce one occurrence and one URL (Task 4).
4. A title-only correction after a venue edit preserves the original event address (Task 4).
5. A losing flyer replacement must not displace the winning file or make another event's file reachable (Task 6).

---

## File map and execution conventions

| Boundary | Ownership |
| --- | --- |
| `src/layouts`, `src/components`, `src/styles`, `public/brand` | Shared brand, controls and presentation |
| `src/catalog` | Validated inputs and deterministic local-time rules, independent of HTTP |
| `src/server`, `drizzle/` | Server-only credentials, persistence, transactions and file access |
| `src/pages` | Astro pages and thin HTTP handlers |
| `tests` | Vitest domain tests and Playwright against the running server |

Use npm with a lockfile and Node 24. Configure the Node standalone adapter for local verification. Preserve existing documents; scaffold in place. Record each verified checkpoint in [task 0001](../../../tasks/done/0001-build-majmoo-agenda.md) using the [project workflow](../../workflows/project-records.md). This directory is not a Git repository. Perform the commit steps only if the workspace is under Git at execution time, staging only that task's files.

### Task 1: Serve the branded public shell

**Files:** Create `package.json`, `package-lock.json`, `.gitignore`, `astro.config.mjs`, `tsconfig.json`, `components.json`, `vitest.config.ts`, `playwright.config.ts`, `src/lib/utils.ts`, `src/styles/global.css`, `src/layouts/Site.astro`, `src/components/Wordmark.astro`, `src/pages/index.astro`, `public/brand/{majmoo-mark.svg,moonrise.svg,manrope-latin.woff2,OFL.txt}`. Test: `tests/shell.spec.ts`.

**Interfaces:** Consumes the archived files verbatim. Produces `Site.astro` with `{ title: string }` and a default slot, `Wordmark.astro` with no props, `cn(...inputs: ClassValue[]): string`, and a request-rendered `/`.

- [ ] **1. Configure the harness.** Set up Astro 7, `@astrojs/node` 11, `@astrojs/react` 7, React 19, strict TypeScript, `@/*` → `src/*`, Tailwind 4 via Vite, and [shadcn's Astro setup](https://ui.shadcn.com/docs/installation/astro). Use `output: 'server'`. Define `dev`, `build`, `check` (`astro check`), `test` (`vitest run` on `*.test.ts`) and `e2e` (`playwright test` on `*.spec.ts`). Playwright starts an isolated app on `127.0.0.1:4322`. Ignore `.env*` except `.env.example`, dependencies, builds, test outputs and local tool state.
- [ ] **2. Write the failing shell test.** `test('Dutch site identity')`: `await page.goto('/')`; `await expect(page).toHaveTitle('Agenda · Majmoo.nl')`; `await expect(page.getByRole('link', {name:'Majmoo.nl', exact:true})).toHaveAttribute('href','/')`; `await expect(page.locator('html')).toHaveAttribute('lang','nl')`.
- [ ] **3. Run** `npx playwright install chromium`, then `npm run e2e -- tests/shell.spec.ts`. Expect missing page/wordmark.
- [ ] **4. Implement** `Site`, `Wordmark` and the agenda heading. Copy the four assets, load the local font with script fallbacks and map the specified colours to shadcn variables. Use an empty image alt beside the full text link. Set `site: 'https://majmoo.nl'` and emit canonical URLs from the pathname.
- [ ] **5. Verify** `npm run e2e -- tests/shell.spec.ts`, `npm run check` and `npm run build` all exit 0.
- [ ] **6. Commit** `feat: serve the Majmoo.nl site shell`.

### Task 2: Validate occurrences and classify the agenda

**Files:** Create `src/catalog/event.ts`, `src/catalog/schedule.ts`, `tests/schedule.test.ts`. Modify `package.json`, `package-lock.json` for Zod and `@js-temporal/polyfill`.

**Interfaces:** Produce Zod `eventInput` and inferred `EventInput` with `key`, `title`, `kind: 'Les' | 'Lezing'`, `date`, optional `startTime`, `endDate`, `endTime`, `description`, `venueId`, `organiserId`, `address`, `city` and `speakerIds: string[]` defaulting to `[]`. `Schedule` picks the four date/time fields. `bounds(s: Schedule): { sortAt: Date; expiresAt: Date }` and `formatDay(date: string): string` serve writes and views.

- [ ] **1. Write tests** with `it.each` for `bounds(s).expiresAt.toISOString()`:

  | Schedule | Expected exclusive expiry |
  | --- | --- |
  | `{date:'2026-03-29'}` | `2026-03-29T22:00:00.000Z` |
  | `{date:'2026-12-18',startTime:'19:30'}` | `2026-12-18T23:00:00.000Z` |
  | `{date:'2026-12-18',startTime:'23:30',endDate:'2026-12-19',endTime:'01:30'}` | `2026-12-19T00:30:00.000Z` |

  `it('rejects invalid local times')`: `expect(() => bounds(s)).toThrow()` for February 30, spring-gap `2026-03-29 02:30`, an end before the start and an end date alone. `it('keeps date-only input')`: `expect(eventInput.parse({key:'a',title:'درس',kind:'Les',date:'2026-12-18'}).startTime).toBeUndefined()`.
- [ ] **2. Run** `npm test -- tests/schedule.test.ts`. Expect missing module.
- [ ] **3. Implement** strict ISO calendar dates and `HH:mm` times. Resolve local times explicitly in Amsterdam, rejecting nonexistent times and choosing the earlier instant for repeated times. Default an explicit end time to the same date; otherwise expire at the next local midnight. Use local midnight for date-only sorting only. Validate nonblank titles, URL-safe keys and UUID references. Format Dutch day names with `nl-NL`.
- [ ] **4. Verify** `TZ=UTC npm test -- tests/schedule.test.ts` passes independently of host time.
- [ ] **5. Commit** `feat: validate Amsterdam event schedules`.

### Task 3: Give the agent authenticated reference lookup and editing

**Files:** Create `compose.yaml`, `.env.example`, `drizzle.config.ts`, `drizzle/` migrations, `src/server/{db,schema,private,references}.ts`, `src/pages/api/private/{speakers,places}/[...id].ts`, `tests/{agent.ts,references.spec.ts}`. Modify `playwright.config.ts`, `package.json`, `package-lock.json`.

**Interfaces:** `db` is the Drizzle `postgres-js` client. Export `speakers`, `places` tables, `privateRoute(handler: APIRoute): APIRoute` and `referenceRoutes(kind: 'speakers'|'places'): {GET: APIRoute; POST: APIRoute; PATCH: APIRoute}`. Each reference has UUID `id`, `name`, `aliases: string[]`; places also have `venue: boolean`, `organiser: boolean` and optional `address`, `city`, `description`. Tests use `agent(request: APIRequestContext, method: string, path: string, data?: unknown): Promise<APIResponse>` with paths relative to `/api/private/`.

- [ ] **1. Prepare isolated storage.** Run `docker info` first; start Docker Desktop if needed. Configure loopback-only PostgreSQL 17 and private MinIO with separate development/test databases and buckets. Load server-only `DATABASE_URL`, `PUBLISH_TOKEN` and `SITE_ORIGIN`. Give both Playwright workers and the web server the same test values (`SITE_ORIGIN=http://127.0.0.1:4322`); fail closed if `TEST_DATABASE_URL` is absent or points to the development DB. Add `db:generate`, `db:migrate`, `db:test` scripts for Drizzle Kit (last migrates only the test DB). Run `docker compose up -d --wait`; expect healthy services.
- [ ] **2. Write** `test('private references')`: unauthenticated GET and POST → `expect(response.status()).toBe(401)`; assert no write. `test('ambiguous alias')`: create two distinct speakers sharing a unique alias; `expect(matches.map(x=>x.id).sort()).toEqual([a.id,b.id].sort())` for case-insensitive lookup. PATCH a dual-role place; assert unchanged ID and updated city. Reject a place with neither role.
- [ ] **3. Run** `npm run e2e -- tests/references.spec.ts`. Expect 404 instead of 401.
- [ ] **4. Implement** the two tables and migrations. Wrap every private handler with Bearer authentication before parsing, fail closed without a secret, return `Cache-Control: no-store` and structured `{code,field?,message}` errors. GET `?q=` searches names and aliases literally, POST creates, PATCH `/:id` updates only supplied fields. Return arrays for searches and a single record for writes; use 201/200, 400 malformed, 404 missing, 422 invalid.
- [ ] **5. Verify** `npm run db:test` and `npm run e2e -- tests/references.spec.ts` pass. Confirm the private credential is absent from rendered HTML and client assets.
- [ ] **6. Commit** `feat: protect agent catalog lookup and editing`.

### Task 4: Publish exactly once and preserve event history

**Files:** Modify `src/server/schema.ts`, `drizzle/`, `tests/agent.ts`. Create `src/server/events.ts`, `src/pages/api/private/events/[...key].ts`, `tests/publishing.spec.ts`.

**Interfaces:** Consume `db`, `privateRoute`, `eventInput`, `bounds`. Return `Receipt = {key:string; slug:string; url:string; revision:number; state:'published'|'withdrawn'}`. `publish(input: EventInput): Promise<Receipt>`, `correct(key: string, revision: number, changes: EventChanges): Promise<Receipt>`, `withdraw(key: string, revision: number): Promise<Receipt>`, `findEvents(title?: string, date?: string): Promise<(Receipt & Pick<EventInput,'title'|'date'|'kind'>)[]>`. `EventChanges` accepts a subset of input fields except `key`; null clears optional values, `[]` clears speakers. Export Drizzle `events` and `eventSpeakers`, and test helper `createEvent(request: APIRequestContext, overrides?: Partial<EventInput>): Promise<Receipt>` using a fresh UUID key by default.

- [ ] **1. Write** `test('parallel retry')`: use one `input` with a unique title, key and date; `const [a,b]=await Promise.all([createEvent(request,input),createEvent(request,input)])`; `expect(a).toEqual(b)`; search by title and date → `expect(rows).toHaveLength(1)`. `test('revision lifecycle')`: correct at revision 1 → same URL, revision 2; replay the original POST and find by corrected title → same key and revision 2; stale correction and withdrawal → 409; withdraw at 2; retry → `expect(retry).toMatchObject({state:'withdrawn',revision:3})`.
- [ ] **2. Write** `test('historical snapshots')`: publish using a venue, change its address, then correct only the title; `expect(snapshot.address).toBe(originalAddress)`. Assert an explicit event address wins. Unknown speaker, wrong place role and invalid date → 422 with field; unauthenticated create → 401. Assert no matching listings. Use the test DB for snapshot inspection.
- [ ] **3. Run** `npm run e2e -- tests/publishing.spec.ts`. Expect missing publishing routes.
- [ ] **4. Implement** unique key and immutable UUID slug, revision starting at 1, original schedule plus indexed `sortAt`/`expiresAt`, foreign keys and snapshots. Save ordered speaker names, venue name/address/city and organiser name/description. Keep event address overrides separate. In one transaction check the key before resolving references, validate all roles, insert with conflict handling and return the winning record on duplicate. Build public URLs from trusted `SITE_ORIGIN`. Refresh only explicitly changed links. Guard edits and withdrawal atomically by key, published state and revision; increment revision once and retain tombstones.
- [ ] **5. Expose** authenticated POST `/events`, GET `/events?title=&date=` including withdrawn matches, PATCH `/events/:key` with `{revision,changes}` and DELETE `/events/:key` with `{revision}`. Validate merged corrections. Return 409 on a stale or withdrawn mutation; reject edits to key, slug or server fields.
- [ ] **6. Verify** `npm run db:test` and `npm run e2e -- tests/publishing.spec.ts` pass including concurrent retries.
- [ ] **7. Commit** `feat: publish revisioned events with historical snapshots`.

### Task 5: Browse the live Resonance Split agenda and event pages

**Files:** Create `src/server/public-events.ts`, `src/components/{AgendaFilters.tsx,EventRow.astro}`, `src/components/ui/{button,input,native-select}.tsx`, `src/pages/agenda/[slug].astro`, `tests/agenda.spec.ts`. Modify `src/pages/index.astro`, `src/styles/global.css`, `package.json`, `package-lock.json`.

**Interfaces:** Consume Task 4's tables and Task 2's `formatDay`. `PublicEvent` contains `slug`, `title`, `kind`, `Schedule` fields, `speakers: string[]`, optional `description`, `venue`, `address`, `city`, `organiser`, `organiserDescription` (strings). `agenda(params: URLSearchParams, now: Date): Promise<{items:PublicEvent[];cities:string[]}>`; `bySlug(slug:string): Promise<PublicEvent|null>`. `AgendaFilters` accepts `{params: URLSearchParams; cities:string[]}` server-side; `EventRow` takes `{event:PublicEvent}`.

- [ ] **1. Write** `test('immediately readable')`: publish an event with two speakers and a dual-role place, visit its returned URL, assert `await expect(page).toHaveTitle(title+' · Majmoo.nl')`, schedule, address, speakers, organiser description and back link. Verify title `<em>درس</em>` renders literally. For a minimal listing assert `await expect(page.locator('time[datetime*="T"]')).toHaveCount(0)`. After withdrawal expect 404 and no agenda entry.
- [ ] **2. Write** `test('browse by period, search and city')`: seed distinct future and past dates plus two events on one date. Assert ascending/descending link order, one heading per day, exact city plus speaker search, empty-state reset, keyboard navigation and `expect(documentWidth).toBeLessThanOrEqual(viewportWidth)` at 320, 390, 900, 1024 and 1440px. In a DB test in this suite call `agenda` with injected `now` just before and exactly at Task 2's overnight expiry; expect the event to move from upcoming to past once.
- [ ] **3. Run** `npm run e2e -- tests/agenda.spec.ts`. Expect missing links and detail page.
- [ ] **4. Implement** published-only projections from snapshots, preferring event address and city overrides. Filter `expiresAt > now` for upcoming, `<= now` for past; sort by `sortAt` then slug, reversing for past. GET parameters `periode=afgelopen`, `q` (title, speaker or city), `stad` (exact city); preserve other filters during period switches. Group by local start date. Set `Cache-Control: no-store` on both pages.
- [ ] **5. Render** the archived Split composition, sticky left panel above 900px, shallow illustration otherwise. Use shadcn Button, Input and Native Select with real GET forms and links. Keep `Aankomend`, `Afgelopen`, `Zoeken`, `Alle steden` and `Wis filters`. Use semantic headings, visible focus, `lang="nl"` and `dir="auto"` for submitted text. Render practical details as escaped text before the flyer; omit absent fields. Return HTTP 404 for missing/withdrawn slugs. Keep references as text.
- [ ] **6. Verify** `npm run e2e -- tests/agenda.spec.ts` passes. Compare desktop and phone captures to the archive, including the full wordmark, long titles, moon crop and an empty agenda. Keep fictional data in tests only.
- [ ] **7. Commit** `feat: browse the live Majmoo.nl agenda and details`.

### Task 6: Attach and serve original flyers, then prove the release

**Files:** Create `src/server/flyers.ts`, `src/pages/api/private/events/[key]/flyer.ts`, `src/pages/flyers/[slug]/[version].ts`, `tests/flyers.spec.ts`, `README.md`. Modify `src/server/{schema,public-events}.ts`, `drizzle/`, `src/pages/agenda/[slug].astro`, `.env.example`, `compose.yaml`, `playwright.config.ts`, `package.json`, `package-lock.json`.

**Interfaces:** Consume `privateRoute`, `events`, `Receipt` and `bySlug`. Add optional `flyerUrl: string` to `PublicEvent`. `attach(key:string, revision:number, file:File): Promise<Receipt & {flyerUrl:string}>`; `serve(slug:string, version:string): Promise<Response>`. Public URL `/flyers/<slug>/<version>`.

- [ ] **1. Write** `test('original flyer')`: attach a PNG, assert `expect(await response.body()).toEqual(originalBytes)` and the detail link follows the address. Replace with a PDF; old URL → 404. Withdraw; current URL → 404. `test('racing uploads')`: upload two distinct images at the same revision; `expect(statuses.sort()).toEqual([200,409])`; fetch the winner and compare bytes. Swap in a second slug → 404. Reject an unauthenticated upload and mismatched file type.
- [ ] **2. Run** `npm run e2e -- tests/flyers.spec.ts`. Expect missing endpoint.
- [ ] **3. Implement** authenticated PUT `/events/:key/flyer` under `/api/private` with multipart `revision` and `file`. Use `@aws-sdk/client-s3` and server-only `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. Provision private local buckets in setup. Accept signature-checked JPEG, PNG, WebP or PDF up to 10 MiB as an initial limit. Upload under a new UUID, then atomically swap the version and increment the event revision using Task 4's conditions. On failure discard only the unlinked candidate.
- [ ] **4. Implement** the public GET handler checking the published slug and current version before streaming with correct MIME, `nosniff` and `no-store`. Never expose storage credentials or permanent bucket links. Add `Originele flyer` after practical details, with an image preview for images and a link to the original for all formats.
- [ ] **5. Document** local startup, environment, migrations, isolated testing and authenticated HTTP examples in `README.md`: lookup → publish → attach → recover revision → correct → withdraw. Include duplicate-key and stale-write responses.
- [ ] **6. Verify** `npm run db:test`, `npm test`, `npm run check`, `npm run build`, `npm run e2e` all pass. Run the built server against local services and repeat the documented flow without rebuilding. Confirm immediate public reads, no private profiles, and both detail and file 404 after withdrawal. Record evidence in task 0001.
- [ ] **7. Commit** `feat: serve versioned original flyers through published events`.
