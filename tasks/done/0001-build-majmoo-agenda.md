# 0001: Build the Majmoo.nl agenda

Created by: GPT-6.2 Sol Fast
Date: 2026-12-17
Context: [Agenda design](../../docs/superpowers/specs/2026-12-17-majmoo-agenda-design.md), [implementation plan](../../docs/superpowers/plans/2026-12-17-majmoo-agenda.md), [publishing decision](../../decisions/accepted/0001-agent-first-catalog.md), [Astro decision](../../decisions/accepted/0002-use-astro.md)

Build a public shadcn/ui agenda for upcoming and past lessons and lectures, with a private publishing API and reusable speaker, place, and organisation records.

## Remaining

- [x] Review the written design.
- [x] Identify the preferred parts of the new concepts from the user's screenshots.
- [x] Preview a simple nighttime version of Horizon's landscape with Resonance's agenda, comparing banner and split placement.
- [x] Check the two placements, mobile layout and matching 4:5 example.
- [x] Confirm the shared identity and update the draft design.
- [x] Archive and verify the selected Split layouts, Social card, source artwork and proposed Open Graph adaptation.
- [x] Get approval for the written design.
- [x] Verify the full Majmoo.nl name on the selected agenda and both archived covers.
- [x] Write the implementation plan.
- [x] Check the plan for spec coverage, concrete steps, consistent interfaces, five risk cases and proportion.
- [x] Get the user's plan review and execution preference.
- [x] 1. Serve and review the Majmoo.nl Astro shell.
- [x] 2. Verify Amsterdam schedules and occurrence validation.
- [x] 3. Verify protected reference lookup and editing.
- [x] 4. Verify publishing, corrections and withdrawal.
- [x] 5. Verify the live Split agenda and event pages.
- [x] 6. Verify original flyer access and the built app.
- [x] Resolve final review findings on test isolation, speaker recovery, invalid inputs and flyer HEAD responses; verify the amended build.
- [x] Build and verify the agenda, event detail pages, and private publishing flow.

## Scratchpad

- GPT-6.2 Sol Fast: Confirmed that only events have public pages, the publishing agent can publish directly, and the user chose an application database and private API over a CMS. Wrote the draft design.
- GPT-6.2 Sol Fast: Sent the draft for a builder review. Checked the local record links and confirmed that shadcn/ui officially supports the proposed Next.js stack.
- GPT-6.2 Sol Fast: Addressed the builder review with event lookup, retry-safe corrections and withdrawal, flyer availability rules, event-specific historical details, and overnight events. These are proposed defaults for design approval.
- GPT-6.2 Sol Fast: The user chose Astro and asked for a brand identity shared between the site and future social graphics. Updated the design and recorded the framework decision; the brand direction remains open.
- GPT-6.2 Sol Fast: The user confirmed the identity starts from scratch. Captured the confirmed audience, publishing workflow, stack, and cross-channel brand requirements in `PRODUCT.md`.
- GPT-6.2 Sol Fast: Opened a visual comparison of Dispatch, Timeboard, and Red Thread. Each includes the same agenda and social event announcement. Awaiting the user's direction; the comparison is under `.superpowers/brainstorm/37550-1797530446/`.
- GPT-6.2 Sol Fast: The user kept Red Thread in consideration and asked for more options. Added Courtyard, Folio, and Saffron Press to the open brand preview, with Red Thread still available for comparison.
- GPT-6.2 Sol Fast: The user selected Folio's colours and Red Thread's UI. Applied the combination to the agenda and social mockups and recorded it in the first-release design.
- GPT-6.3 Astra Fast: The user reopened the visual choice and asked for three independent concepts. Created Horizon, Resonance, and Aperture in the companion's `majmoo-three-new-identities.html` with sample Dutch events and matching social examples. The earlier palette in the design doc is pending reconsideration.
- GPT-6.3 Astra Fast: Fixed the Aperture photo overflowing at 320px. Checked the agenda layouts at 320, 390, 768, 1024 and 1440px with no remaining overflow. Tested archive, city filter, search, details and social-post navigation in each design. Saved a side-by-side comparison at `.superpowers/brainstorm/37550-1797530446/content/majmoo-study.png`. Awaiting feedback.
- GPT-6.3 Astra Fast: Checked both of the user's reference crops. They like Resonance but dislike its large geometric illustration panel, and love Horizon's illustrated landscape banner. They asked to see a simpler dark version of that landscape for Resonance. Keep the visual decision open for review.
- GPT-6.3 Astra Fast: Drew `moonrise.svg` with a mint moon, distant hills, mosque and winding path. Added `resonance-moonrise.html` and `moonrise.css` in the same companion, reusing the Resonance agenda, logo, details and social controls from `fresh-studies.js`. Banner and Split compare the two artwork placements. Browser review next.
- GPT-6.3 Astra Fast: Initial screenshots and a browser geometry check showed the phone banner text meeting the moon and the split illustration clipping it by up to 33px on narrower desktops. Tested sizing the portrait against the panel width and reducing the phone crops. This gave 18px or more clearance in the affected examples; applied those adjustments.
- GPT-6.3 Astra Fast: Verified Banner, Split and Social at nine widths from 320 to 1440px with no overflow, moon/title collisions or clipping of the mosque. Tested past events, empty-state recovery, city and search filters, keyboard navigation, event details and matching social previews. No browser errors. Saved `content/moonrise-banner.png`. Awaiting the user's layout preference.
- GPT-6.3 Astra Fast: The user chose [Resonance Split](../../decisions/accepted/0003-resonance-split.md). Updated the draft and product context, and recorded [future event link previews](../0002-event-link-previews.md) so the Social reference is discoverable when implementing `og:image`.
- GPT-6.3 Astra Fast: The first asset copy failed because the archive directory did not yet exist. Created it with the standalone rosette and editable `covers.html` artboards. Use the browser tool for clean captures; Playwright is not installed as a project dependency.
- GPT-6.3 Astra Fast: Saved clean desktop and mobile captures of the selected study and the original 1080 × 1350 Social post. Rendered a 1200 × 630 OG example with the same event, plus a portrait proof from the editable source. Inspected both formats; the browser loaded the local Manrope and artwork without errors. Added the [archive guide](../../docs/design/resonance-split/README.md).
- GPT-6.3 Astra Fast: Verified 36 local links across six documents, all four PNG dimensions, SVG references, offline cover assets and font license. Both preview images matched the archived files byte-for-byte. The visual choice is confirmed; next step is approval of the written first-release design.
- GPT-6.3 Astra Fast: The user approved the first-release design with the name **Majmoo.nl**. Updated the wordmark and naming in the design, project records, editable covers and companion. The companion now opens on Split. Preparing fresh exports and the implementation plan.
- GPT-6.3 Astra Fast: Re-exported the two agenda screenshots, 1080 × 1350 social graphic and 1200 × 630 Open Graph example. Checked Manrope, the title and full wordmark on the cover artboards, agenda, modal and post down to 320px without clipping or browser errors. Refreshed the companion image copies.
- GPT-6.3 Astra Fast: Drafted the six-task plan. Node 24 and Docker Compose are installed; Docker's daemon was stopped and this directory is not a Git repository. The plan includes local database setup and a non-Git checkpoint path.
- GPT-6.3 Astra Fast: Reviewed against the approved spec and clarified test isolation, corrections, retry cases and historical snapshots. Verified 6 tasks, 39 steps, 5 review cases, full naming and 44 local links. Awaiting plan review and the choice of execution approach.
- GPT-6.3 Astra Fast: The user chose subagent-driven execution. The review script needs Git; this folder has no repository, so use temporary external review snapshots for diffs and record verified stages here.
- GPT-6.3 Astra Fast: Docker's window was running but its backend sockets refused connections. Launching the application with `open -g -a Docker` restored engine 29.5.3. Upstream MinIO container manifests were unavailable from Docker Hub and Quay. Verified the pinned Silo MinIO fork manifest for local development and tests.
- GPT-6.3 Astra Fast: After the reported timeout, found the Astro source, tests and build directory intact. Rejoined the original Task 1 worker for the verification handoff. Confirmed Docker 29.5.3 and the separate interactive Split design preview (HTTP 200, Majmoo.nl agenda rendered in Chromium).
- GPT-6.3 Astra Fast: Task 1 Playwright went from 404 to passing. Astro check, server build and standalone browser smoke checks passed. Vitest has no unit files until Task 2. `npm audit --omit=dev` identified five moderate findings through Astro's SVG tooling; current SVGO and css-select request css-what ^7, outside the fixed 8.1 range. No visitor-supplied SVG processing in this design.
- GPT-6.3 Astra Fast: Shell passed independent spec and quality review. Compared all four public brand assets directly against the archive: identical.
- GPT-6.3 Astra Fast: Task 2 passed review. 25 tests passed under both UTC and the host timezone, including DST and overnight cases. `npm run check` reported zero diagnostics. The PostgreSQL 17 and Silo images are available locally.
- GPT-6.3 Astra Fast: Compared the archived phone and desktop references with the original Split layout styles. Saved the layout and interaction expectations for the live implementation in `.impeccable/surfaces/src-pages-index-astro.md`.
- GPT-6.3 Astra Fast: Task 3 implemented private speaker and place routes. Local Compose PostgreSQL and Silo healthy, both databases migrated, both buckets private. Verified unauthenticated requests fail, ambiguous aliases return distinct records, and test connections use a separate database. 7 browser/API tests, 25 unit tests, check and build passed; no publish token found in client assets.
- GPT-6.3 Astra Fast: Reviewer found the test URL guard accepted an IPv4-mapped IPv6 alias for the development database. Reproduced with synthetic URLs without connecting. Requested a fix and regression coverage. Independently verified loopback health, `.env` mode 0600 and absence of local secrets in client assets.
- GPT-6.3 Astra Fast: Task 3 passed re-review. Normalized loopback forms with Node's BlockList. Regression tests went from four failures to all seven passing; independent check confirmed the mapped alias is blocked.
- GPT-6.3 Astra Fast: Task 4 added event publication, lookup, correction and withdrawal with ordered snapshots, stable URLs and a shared row-lock revision guard. Applied the migration to the test DB. Seven publishing tests, 14 total E2E and 32 unit tests passed. Independent review requested.
- GPT-6.3 Astra Fast: Task 4 passed independent spec and quality review. Concurrent retries return the same receipt, stale edits lose, and unmodified historical details stay intact.
- GPT-6.3 Astra Fast: The live agenda and detail pages passed 6 focused browser tests, 20 total E2E and 32 unit tests, check and build. Reviewed populated, empty, filtered and long-title states and the reader against the original Split layout. Browser checks covered 320–1440px and axe found no violations in the sampled states. The design detector returned no findings.
- GPT-6.3 Astra Fast: Task 5 passed spec and quality review. Independent visual disposition: ship. Confirmed the Dutch language tag and brand variables in the shared shell. Visual captures retained in `.impeccable/review/`. Requested a reusable design token reference from the implemented styles.
- GPT-6.3 Astra Fast: Saved the [implemented design tokens](../../DESIGN.md) and verified the v2 design sidecar holds nine components. Preserved the original archive as the visual source for sharing and future adaptations.
- GPT-6.3 Astra Fast: Task 6 implemented authenticated upload, image preview and streaming of versioned originals. The built adapter initially reset a keep-alive connection on oversized chunked uploads. Draining excess bytes fixed it; exact 10 MiB succeeded, oversize returned 413. Both databases have three migrations. 32 unit, 24 dev and 24 built E2E tests passed. The documented workflow verified original bytes, race handling and link revocation. Independently checked 35 build files for credentials, development still empty, both services healthy.
- GPT-6.3 Astra Fast: Launched a temporary loopback preview of the standalone build on port 4335 with the seven fictional entries from the approved study in a separate test schema. Chromium saw five upcoming, two past. End did not change the native select on this platform; keyboard typeahead 'u' selected Utrecht, filtered to two results and opened the correct Dutch details.
- GPT-6.3 Astra Fast: Task 6 passed independent review. Confirmed flyer replacement uses the event row lock and retrieval checks publication state before object access. All six stages ready for cross-application review.
- GPT-6.3 Astra Fast: Final review found the test URL guard accepted unspecified addresses (confirmed via synthetic URLs), and event lookup lacked ordered speaker IDs needed to extend a listing after renames. Requested one fix wave including blank overrides, long keys and metadata-only flyer HEAD.
- GPT-6.3 Astra Fast: Independent re-review confirmed all five fixes. Test configuration rejects unspecified hosts on either side. Private lookup returns speaker IDs in order alongside the revision. Event keys are limited to 200 URL-safe characters. Blank address/city overrides return 422; null clears them on correction. Flyer HEAD now reads object metadata after checking publication and version.
- GPT-6.3 Astra Fast: A compatibility check expecting no historical violations failed in the isolated test database. Matched all three to the failing-before-fix tests: one blank creation, one blank correction and one 201-character key. The three targeted tests passed against the final Node build; a second read found the same three old keys and no new violations. No pre-release fixture migration needed. Development has zero events, speakers and places; both databases have three migrations.
- GPT-6.3 Astra Fast: Final application files match the independently reviewed snapshot. `npm test` passed 40/40, `npm run check` reported no diagnostics, `npm run build` succeeded, `npm run e2e` and `E2E_BUILT=1 npm run e2e` each passed 29/29. Both services healthy, `.env` mode 0600, no local credentials detected in 35 build files. Restarted the isolated sample preview on port 4335 with the amended build and checked five upcoming, two past, Utrecht and speaker search, event detail 200 and anonymous private lookup 401.
- GPT-6.3 Astra Fast: Completed the approved local release in place. This directory has no Git repository. The [setup and publishing guide](../../README.md) includes the authenticated HTTP workflow. Production hosting is open per the approved design; generated link previews are tracked separately in [task 0002](../0002-event-link-previews.md).
