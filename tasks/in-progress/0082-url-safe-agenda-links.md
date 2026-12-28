# 0082: Make every agenda link URL-safe

Created by: Sonnet 5.5
Date: 2026-12-28
Context: [decision 0004](../../decisions/accepted/0004-readable-agenda-links.md), [decision 0019](../../decisions/accepted/0019-url-safe-agenda-links.md), [task 0003](../done/0003-stable-type-and-readable-urls.md), `event_path_segment` in `drizzle/0003_event_paths.sql`, `reservePaths` in `src/server/event-paths.ts`, historical-path redirect in `src/pages/[org]/[slug]/[...date].astro`

WhatsApp previews for `/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib` keep losing their image. The address contains `ı`, which WhatsApp handles badly when pasted raw. `event_path_segment` folds Latin accents but deliberately keeps every other letter, so Arabic and letters such as `ı` and `ʿ` reach public addresses.

Goal: every public address uses only `a-z`, `0-9` and hyphens. Existing addresses that fall outside that move to a clean address and the old one redirects to it. Event and organiser addresses use the same function, so both are covered.

## Design (approved 2026-12-28)

- Replace `event_path_segment` through a new migration. Fold accents as today, add letters that do not decompose (`ı→i`, `ß→ss`, `ø→o`, `ł→l`, `đ→d`, `æ→ae`, `œ→oe`), and replace any run of characters outside `a-z0-9` with one hyphen. Drop Arabic and other non-Latin letters. An empty result falls back to `activiteit` or `organisatie`, as it does today.
- Do not depend on the database locale. Today `[:alnum:]` depends on it.
- Existing addresses are permanent. The migration only re-addresses the ones that are not URL-safe (inventory below). The old path stays in `event_paths` with no position, so the existing historical-path handling redirects it.
- Organiser addresses: `organisations.slug` for `Dr. Mesut Süzen Hocamızın Dersleri` changes the same way. Its events get a new active path and keep the old one as history.
- Withdrawn paths stay reserved, so a new address cannot collide with one.

## Inventory of public addresses on 2026-12-28

Taken from the live agenda and archive. Addresses marked **change** contain characters outside `a-z0-9-`.

| Address | Safe? |
| --- | --- |
| `/dawahnl/a-life-dedicated-to-tawheed-and-the-sunnah` | yes |
| `/dawahnl/de-6-fundamenten` | yes |
| `/dr-mesut-suzen-hocamızın-dersleri/al-aqida-al-tahawiyya` | **change** (organiser) |
| `/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib` | **change** (organiser) |
| `/masjid-al-imaan/winterdawrah-dag-1` | yes |
| `/masjid-al-imaan/winterdawrah-dag-2` | yes |
| `/masjid-al-mukaram/conferentie-dag-2` | yes |
| `/masjid-al-mukaram/conferentie-dag-3` | yes |
| `/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jamaʿah` | **change** (`ʿ`) |
| `/masjid-al-mukaram/de-nachtreis-en-hemelvaart-al-isra-wal-mi-raj-deel-2` | yes |
| `/masjid-al-mukaram/de-reis-van-de-profeet-naar-ta-if` | yes |
| `/masjid-al-mukaram/het-bekeringsverhaal-van-abu-dharr-al-ghifari` | yes |
| `/masjid-al-mukaram/het-bekeringsverhaal-van-salman-al-farisi` | yes |
| `/moskee-al-ihsane/etiquette-van-een-moslim` | yes |
| `/moskee-al-karama/dawrahconferentie-dag-1` | yes |
| `/moskee-al-karama/dawrahconferentie-dag-2` | yes |
| `/moskee-al-karama/dawrahconferentie-dag-3` | yes |
| `/moskee-arrabitha-al-islamia/een-gezellige-avond` | yes |
| `/moskee-el-hijra/handvatten-vanuit-de-islam-voor-hedendaagse-problemen` | yes |
| `/moskee-el-oumma/mijn-islamitische-identiteit` | yes |
| `/stichting-oelfa/belangrijke-lessen-voor-de-gehele-gemeenschap` | yes |

Dated occurrence links (`/<org>/<slug>/YYYY-MM-DD`, `.ics`) follow their parent address. Previously shared links are not listed. The migration must read `event_paths` in production, which also holds withdrawn and historical rows, and report the final old-to-new mapping before and after.

## Remaining

- [x] Query production `event_paths` and `organisations` for the complete list. Result: 5 active rows moved, the 3 visible events plus 2 withdrawn Mukaram events with Arabic addresses, and one organiser
- [x] Write failing tests: ASCII-only output, `ı`, `ʿ`, Arabic-only title, accents, reserved names, UUID-shaped titles, and the existing Arabic path tests (`tests/publishing.spec.ts`, `tests/preview.spec.ts`) updated
- [x] New migration replacing `event_path_segment`, re-addressing non-safe event and organiser paths, and keeping old paths as history (`drizzle/0016_url_safe_paths.sql`)
- [x] Check redirects: old event address, old organiser address, dated occurrence links, `/og/...` and `.ics` for the old address
- [x] Decide whether the historical redirect should be 301 instead of 302 (stays 302, see decision 0019)
- [x] README note on the address rules; new decision 0019 extending 0004 and replacing its earlier handling of letters
- [x] Run the full test suite locally (`npm test`, `npx playwright test`, `npm run check`)
- [x] Final review fixes: decision 0019 claim about the 3 events and header (`Extends`), advisory lock in migration 0016, dated `.ics` of an old address tested
- [x] Production rollout: checked the daily backup, saved the two tables, applied 0016 as the migration role, signed and pushed the image pin, verified live
- [ ] Re-share the Dalil al-Talib link in WhatsApp and check the preview image holds (the user does this after the rollout)
- [ ] Optional: long-lived caching (`immutable`) for `/og/...` images, as a separate change

## Scratchpad

- Sonnet 5.5: created task after the user approved the design. Confirmed the old path of an event already redirects (302) through `byPath` when `event_paths.position` is null. Inventory taken from the homepage and archive HTML: 21 events, 3 not URL-safe.
- Sonnet 5.5: Task 3 docs. Added README note on address rules and decision 0019 (0004 stays accepted, gets an `Extended by` link). Decision notes that the 3 publicly visible events moving (two under the Dr. Mesut organiser, the jamaʿah event) are the expected visible effect, not a complete list. Added the missing dated old cover test (`/og<old>/<date>.jpg` gives 302 keeping the date, target is image/jpeg); it passed at once, as the route already handled it. Moved the task to `in-progress` because the production rollout and the WhatsApp re-share are still open and need the user's approval. Not touched: production database, deploy.
- Sonnet 5.5: final-review fix wave. Decision 0019 and this task now say the 3 events are the publicly visible ones and that the migration moves any unsafe active row, so the mapping must be read from production before and after. 0019 header is `Extends: 0004` (0004 stays accepted; its `Extended by` line reworded). Migration 0016 takes `pg_advisory_xact_lock(hashtext('majmoo.event-paths'))`, the same key as `reservePaths`; `tests/migration.spec.ts` passes. The historical-address test also checks the dated `.ics` of an old address (200, `text/calendar`, `URL:` canonical); it needs a future event, since past lessons return 404, so the test creates a second one. `npm run check` is clean.
- Sonnet 5.5: production rollout approved by the user. Merged e244277 to main; CI run 52276641388 passed. Read-only baseline: 5 unsafe active rows (al-aqida-al-tahawiyya, dalil-al-talib, lezing-2026-12-30, and the withdrawn 12-28 and 12-29 isha events), one unsafe organiser slug, no collisions, 16 journal entries, daily backup 7h old, 62 calendar UIDs. Saved a data-only copy of event_paths and organisations. Applied only 0016 with majmoo_migrate over verified TLS through a loopback tunnel after confirming all 16 applied hashes matched the files. Result: no unsafe active rows or slugs, active paths 28 (unchanged), total 33 (old paths kept), no duplicate positions; the two withdrawn events took a -2 suffix. Signed deploy commit 9378cc1 on 8f18003, verified against the live trust key, one line changed in three rendered workloads, server dry run passed. Flux verified and applied it; agenda, channel and umami run sha-e244277 (index sha256:f91137b8...) with zero restarts. Live: old pages, dated links and /og images answer 302 to the new addresses, the new previews are ASCII with a 58 KB JPEG, old and new .ics return the same UID, 62 UIDs identical, homepage, archive and privacy 200. Rollback: restore the previous image pin in a new signed commit; the migration is additive, keep it.
