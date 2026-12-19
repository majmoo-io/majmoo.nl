# Majmoo.nl — stable type and readable agenda links

Visitors should see steady text and be able to recognise and share a listing from its URL. The archive needs its own search identity. This changes navigation, not the Resonance Split layout or the collections.

## Approaches

Use the organiser and title as a permanent path chosen at first publication. The user chose `/agenda` as the fallback: using the venue could misattribute the organiser, and requiring an organiser would delay publication. Regenerating paths on every edit would break shared links.

## Public contract

- Upcoming: `/`. Past: `/afgelopen` with its own title and canonical. Search and city remain optional filters on either route, also without JavaScript. Switching periods keeps the filters; clearing filters stays in the same period. Past event pages link back to the archive.
- Example: `/moskee-de-horizon/kennis-doorgeven`. Without an organiser use `/agenda/kennis-doorgeven`. Use lowercase, hyphenated segments. If a path is taken, append the occurrence date, then a number if needed. Keep allocated paths stable across corrections and withdrawals. The same paths appear in links, canonicals and publishing receipts. No new public organisation pages.
- Backfill existing listings. Permanently redirect `/?periode=afgelopen` and published `/agenda/<uuid>` links in one hop. Withdrawn or unknown listings return 404. Original flyer access and private identifiers keep their existing meaning.
- Preload the existing Manrope font, cache its versioned file and prevent late swaps. Verify a slow font response, repeat navigation, old links, canonical tags, duplicate titles and publishing on the built app.
