# 0038: Show organisers in agenda rows

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Homepage agenda](../../src/pages/index.astro), [event row](../../src/components/EventRow.astro)

Make the conference listings identifiable from the homepage by showing the organiser with the location. Rename Masjid Al Imaan to Masjid Al-Imaan.

## Remaining

- [x] Rename Masjid Al Imaan in production and refresh its published conference listings.
- [x] Correct both Winterdawrah days to Lezing in production.
- [x] Confirm when agenda rows should show the organiser.
- [x] Implement and verify the agenda display locally.
- [x] Roll out the application and migration, enable the option on all four conference listings, and verify production.

## Scratchpad

- GPT-6.2 Sol Fast: The public agenda already loads organiser snapshots alongside speaker names. The row displays speakers and location, but does not use the organiser snapshots. Existing listings need an organiser-link refresh after a reference rename.
- GPT-6.2 Sol Fast: Renamed the organisation to Masjid Al-Imaan and kept the old spelling as an alias. The first public check found the old spelling in the programme note and stopped before the second event. Updated the two notes and verified both existing Winterdawrah URLs now show Masjid Al-Imaan as organiser and venue, with their original flyers.
- GPT-6.2 Sol Fast: The user chose per-event control. The [design](https://github.com/majmoo-io/majmoo.nl/blob/d581d4ada7860bc2afe6365da5c69fcf8d98176e/docs/superpowers/specs/2026-12-20-agenda-organisers-design.md) and [implementation plan](https://github.com/majmoo-io/majmoo.nl/blob/d581d4ada7860bc2afe6365da5c69fcf8d98176e/docs/superpowers/plans/2026-12-20-agenda-organisers.md) use the primary organiser, with existing events defaulting to off.
- GPT-6.2 Sol Fast: Both live Winterdawrah pages now show Lezing. Verified their saved types and the public pages; the URLs and flyers are unchanged.
- GPT-6.2 Sol Fast: Added `showOrganiser` and migration `0012`. The new browser tests failed before implementation, then passed with the full suite (110 unit and 86 browser tests). Also verified both example lines at 320, 390 and 1440 pixels. Review found whitespace could cause a duplicate venue label; reproduced and fixed it before running the full suite again.
- GPT-6.2 Sol Fast: Pushed app revision `d581d4a` to `main` for the [Docker release](https://github.com/majmoo-io/majmoo.nl/actions/runs/50594244932). Checked database health and the 12 existing migration hashes before rollout.
- GPT-6.2 Sol Fast: Verified the signed baseline and rendered the deployment before changing the pinned image.
- GPT-6.2 Sol Fast: Docker CI and publication passed, and both Linux images identified `d581d4a`. The pinned manifest passed server-side dry run. Signing succeeded on the second attempt with the same approved key. Applied `0012`, verified all 13 migration hashes and confirmed Flux verified and applied the signed revision. The new deployment became the sole ready endpoint.
- GPT-6.2 Sol Fast: Enabled `showOrganiser` on both Al-Mukaram conference days and both Al-Imaan Winterdawrah days. A fresh homepage read confirmed the two organiser-city labels across all four Lezing rows. The Thursday lesson still has the option off, and anonymous publishing requests still return 401.
