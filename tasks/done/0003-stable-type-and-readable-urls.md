# 0003: Stabilise fonts and give Majmoo.nl readable public URLs

Created by: GPT-6.3 Astra Fast
Date: 2026-12-17
Context: [First release](0001-build-majmoo-agenda.md), [public agenda](../../src/pages/index.astro), [site layout](../../src/layouts/Site.astro)

Visitors see text jump during navigation. Use `/afgelopen` for the archive and `/<org-slug>/<event-slug>` for public event links so visitors and search engines get clear, stable destinations.

## Remaining

- [x] Reproduce cold and repeat navigation in the preview; trace font timing and layout shifts.
- [x] Check the network waterfall, accessible navigation and CSS against measured changes.
- [x] Trace existing canonical tags, public links and authenticated publishing receipts.
- [x] Settle missing organisers, repeated titles and stable paths for corrections.
- [x] Confirm the routing design and record the implementation plan.
- [x] Fix the font jump and verify the result under slow loading and repeat navigation.
- [x] Implement archive and event paths, preserve filters and redirect previous links.
- [x] Verify publication, existing links, canonicals, withdrawn pages, checks and built preview.

## Scratchpad

- GPT-6.3 Astra Fast: Created after the user's report on the local archive and the Kennis doorgeven detail page.
- GPT-6.3 Astra Fast: Both `/` and `/?periode=afgelopen` advertise `https://majmoo.nl/` as canonical and use the same title. EventRow and publishing receipts hardcode `/agenda/<uuid>`. Only published UUIDs resolve. The reported event is Kennis doorgeven by Moskee De Horizon. The organiser and venue are both optional and the flyer endpoint independently needs the UUID.
- GPT-6.3 Astra Fast: Chromium trace at 1440px with delayed WOFF2: archive h1 229.2→242.9px; detail h1 352.2→368.6px after first paint. CSS discovers Manrope with `font-display: swap`; `/brand` answers `max-age=0` and revalidates on period navigation. Accessibility tree confirms standard period links. The user chose `/agenda` when no organiser is available. Wrote the [short design](../../docs/superpowers/specs/2026-12-17-readable-agenda-links-design.md).
- GPT-6.3 Astra Fast: User approved the design. Traced the example UUID to the live temporary test schema; save those sample IDs before restarting it. PostgreSQL did not expose lc_ctype as a setting; pg_database.datctype confirms en_US.utf8 and the local alnum class retains Arabic. Drafted the [implementation plan](../../docs/superpowers/plans/2026-12-17-readable-agenda-links.md).
- GPT-6.3 Astra Fast: User approved direct execution and final independent review. The previous preview expired and removed its test schema; restored the seven known sample IDs in the temporary launch script. Baseline 40 unit tests passed.
- GPT-6.3 Astra Fast: Delaying the font initially widened the heading from 218.33px to 231.06px. After bundling the same WOFF2, preloading with anonymous CORS, using optional display and reserving the scrollbar gutter, both shell tests passed. The built browser probe measured one preloaded immutable file and 0 transferred bytes on the next page. Its temporary HTTP server closed but PostgreSQL connections kept Node alive beyond the probe timeout.
- GPT-6.3 Astra Fast: Five archive tests failed with the old period parameter. Updated both pages to share Agenda.astro and use explicit route state. All eight agenda tests passed, including the permanent legacy redirect, archive canonical, no-JS form and expiry boundary.
- GPT-6.3 Astra Fast: Five path tests initially failed with UUID URLs. The migration assigned 376 distinct paths to 376 test rows, reserving 40 withdrawn paths. Updated the publisher, public projections and detail routing. All 22 focused tests passed, including concurrency, Arabic, fallback names, edits and withdrawal. Migrated the empty development database. Recorded [decision 0004](../../decisions/accepted/0004-readable-agenda-links.md).
- GPT-6.3 Astra Fast: `npm test` 40/40, `npm run check` zero diagnostics, `npm run build` succeeded and 35/35 E2E passed each on dev and built servers. Verified both original URLs redirect in one 301 hop to a 200 response with its own canonical URL. All seven sample events have readable paths. Requested a final independent review.
- GPT-6.3 Astra Fast: The first browser probe compared Chromium's platform name `Manrope ExtraLight` literally with the CSS alias `Manrope`. Checked the actual custom font and variable range (200–800), verified weights 560/600 and identical source bytes. At 390 and 1440px both archive and detail headings had 0px movement after first paint with a delayed font, no overflow, and 0 font bytes transferred on repeat navigation. The detail back link returned to `/afgelopen`.
- GPT-6.3 Astra Fast: Independent review approved the implementation with no critical or important findings. Verified the reviewed application files match the tested version and the 37 built files contain no local credentials. The review's three optional test and README suggestions are in [task 0004](../in-progress/0004-agenda-test-and-example-polish.md).
