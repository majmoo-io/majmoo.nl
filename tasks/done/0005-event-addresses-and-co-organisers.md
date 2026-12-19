# 0005: Give co-organisers share links and keep the address on the event

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Permanent agenda links](../../decisions/accepted/0004-readable-agenda-links.md), [publisher](../../src/server/events.ts), [public agenda](../../src/server/public-events.ts)

An event can have several organisers, and it can take place somewhere other than any organiser’s address. Each co-organiser should be able to share the same event under its own organisation slug.

## Remaining

- [x] Check the existing address, publishing and URL behaviour against the requested model.
- [x] Agree which link the agenda and canonical tag use for a jointly organised event.
- [x] Define how edits to the list of organisers affect existing shared links and slug collisions.
- [x] Document the design and link the accepted decisions.
- [x] Resolve the independent design check.
- [x] Get approval of the written design before planning implementation.
- [x] Write the implementation plan and check coverage, step detail, types, review cases and proportion.
- [x] Coordinate the plan with recurring lessons (task 0006), then confirm it with the user.
- [x] Implement event-owned addresses, multiple organisations and shared event slugs, preserving existing records and links.
- [x] Verify migration, publishing, concurrent path allocation, agenda links, canonical tags, corrections, withdrawal and flyer access.
- [x] Resolve the independent final review and close the combined release.

## Scratchpad

- GPT-6.3 Astra Fast: User requested direct implementation of both designs. Combined the release into four checkpoints and checked table, path, scheduling and public view dependencies.

- GPT-6.3 Astra Fast: Created task from the user's choice to remove reusable venues and publish each joint event under every organiser using the same available event slug.
- GPT-6.3 Astra Fast: Confirmed that the event currently stores one organiser snapshot and one public path. The effective street and city combine event overrides with venue snapshots. The same stored path drives the agenda, canonical tag, legacy UUID redirect and publishing receipt. The allocator checks only one path before trying a date and number. The new design needs to distinguish each organiser's share link from the single link the agenda uses.
- GPT-6.3 Astra Fast: The user chose the first listed organiser as primary. Recorded [decision 0005](../../decisions/accepted/0005-event-addresses-and-co-organisers.md). A read-only count of legacy test records could not connect to port 55437; Docker's local socket was unavailable. Check the populated data when Docker is available before migration.
- GPT-6.3 Astra Fast: Drafted the [design](../../docs/superpowers/specs/2026-12-18-event-addresses-and-co-organisers-design.md) using the existing schema, publishing API and tests. The edit rules and private API cutover are proposals awaiting review and user approval.
- GPT-6.3 Astra Fast: All 74 local document links resolved. Added a pointer from decision 0004 to its co-organiser extension. Requested a read-only design check.
- GPT-6.3 Astra Fast: The reviewer identified two unavailable historical facts: erased organiser roles and original title bases. Specified migration from current organiser flags or surviving links (including withdrawn events), keeping unclassified places archived. Proposed retaining the full saved slug unless a membership conflict forces a dated replacement, then using the corrected title and date. Added both cases to acceptance checks. Awaiting design approval.
- GPT-6.3 Astra Fast: The user approved the design and reiterated that an organisation may or may not have an address. Clarified optional, independently editable organisation fields in the approved design. Checked the migration chain, validation, existing agent and flyer tests and the isolated preview fixture loader for planning.
- GPT-6.3 Astra Fast: Wrote the [three-task plan](../../docs/superpowers/plans/2026-12-18-event-addresses-and-co-organisers.md). Checked it against the design, interfaces and five review cases, including full/partial/absent addresses. Moved planned public assertions to the public test phase so private API checks can run independently. The approved design and plan are comparable in size. Awaiting plan confirmation; proposed to continue the previous direct execution method with one independent review.
- GPT-6.3 Astra Fast: User added weekly recurrence during plan review. Captured this in task 0006 so its scheduling and URL requirements can inform the publishing work.
- GPT-6.3 Astra Fast: Docker Desktop's backend was offline. Opening Docker restored Compose services. Six initial failures, then 8/8 migration/reference tests passed. The 475 test records had identical hashes for keys, UUIDs, paths, revisions, states, location details and flyer versions after 0004. Development had zero events.
- GPT-6.3 Astra Fast: Input and publishing checks failed against the old API. Fixed an initial Drizzle select without FROM by executing the normaliser with the allocation lock. 44 unit and 15 publishing checks passed including parallel paths, edits and historical snapshots.
- GPT-6.3 Astra Fast: The user chose one upcoming row per series. Treat the event, its organiser list and its share paths in this plan as the reusable foundation. The recurrence work in task 0006 can then select the next date without issuing another set of organiser paths each week. Both plans still need confirmation before implementation.
- GPT-6.3 Astra Fast: Four public checks failed against the old projection. Replaced it with a single optional date route and shared event reader, updated agent instructions and isolated preview. All 18 agenda/flyer tests passed; the full run passed 54 unit, 44 development and 44 built E2E checks. Astro check clean after removing two unused bindings; production build succeeded. Migrated local development and verified zero events, paths and organisations.
- GPT-6.3 Astra Fast: Verified all seven preview UUIDs and the legacy archive link each take one 301 hop to a 200. The weekly example under both `/studiecentrum-de-bron/arabisch-vanaf-het-begin` and `/stichting-wijsheid/arabisch-vanaf-het-begin` returned 200 directly, sharing the primary canonical. Verified no horizontal overflow at 320, 390, 768, 1024 and 1440px and inspected phone and desktop screenshots. Independent review requested for external snapshots 7c93a57..047827e.
- GPT-6.3 Astra Fast: Ran the revised README blocks against the isolated test server. Verified two URLs with the primary first, both flyer uploads and contents, correction, stale revision, withdrawal and duplicate receipt.
- GPT-6.3 Astra Fast: Independent review found blank legacy fields can block corrections. The populated migration test failed with spaces and a tab. Added migration 0005 to turn blank address components into null on both existing and new installations. The empty and populated migration tests passed and the test database went from two blank event addresses to zero. Development has all six migrations, zero events, zero paths and zero organisations.
- GPT-6.3 Astra Fast: Closed after all five findings were reproduced and fixed in external snapshot e05a40b. Verified 61/61 unit tests, 45/45 development and 45/45 built E2E tests, zero Astro diagnostics, clean build and diff check, both direct share links and eight legacy redirects in the rebuilt isolated preview.
