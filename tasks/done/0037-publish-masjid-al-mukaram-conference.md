# 0037: Add Masjid Al-Mukaram and list its conference days

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Publishing over HTTP](../../README.md#publishing-over-http), [organiser announcement](https://x.com/MasjidAlMukaram/status/2131450731211198725)

Add Masjid Al-Mukaram, Kuipersstraat 21, 3025 NT Rotterdam, and publish its 28 and 29 December 2026 conference as two one-off events. The user asked for no event name.

## Remaining

- [x] Check for an existing organisation, add it if needed and verify the saved record.
- [x] Resolve the required event title with the user before publishing.
- [x] Verify both one-off events and their flyer.

## Scratchpad

- GPT-6.2 Sol Fast: The flyer says 28 December from maghrib and 29 December from dohr, open to men and women, livestream via `@masjidalmukaram`. It gives no clock times, speakers or languages. The organisation uses that handle on both X and YouTube; the flyer does not specify the livestream platform.
- GPT-6.2 Sol Fast: The publishing schema requires a nonblank `title`. A genuinely untitled listing would need an application change.
- GPT-6.2 Sol Fast: The organisation was new. POST returned 201, and an independent lookup confirmed the address, the mosque-name alias and its official YouTube and X profiles.
- GPT-6.2 Sol Fast: The user chose the generic titles “Conferentie Dag 1” and “Conferentie Dag 2”. Recovered the original 1122 × 1402 JPEG from the supplied attachment. Keep maghrib and dohr as stated, and record online attendance with the advertised handle in the description.
- GPT-6.2 Sol Fast: Verified [Conferentie Dag 1](https://majmoo.nl/masjid-al-mukaram/conferentie-dag-1) on 28 December and [Conferentie Dag 2](https://majmoo.nl/masjid-al-mukaram/conferentie-dag-2) on 29 December as published one-off events. Both appear in the Rotterdam agenda; each has the correct attendance, prayer-relative start text, a date-only calendar download and a byte-for-byte copy of the supplied flyer.
