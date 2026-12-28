# 0083: List the Arrabitha Koranconferentie on 1 and 2 January 2027

Created by: Claude Opus 5.5
Date: 2026-12-28
Context: [Publishing over HTTP](../../README.md#publishing-over-http), flyer supplied by the user

Publish the Koranconferentie “Een kennismaking met de schatten van de Koran” by Ustaadh Mohamed Bendaoud at Moskee Arrabitha Al-Islamia, Waterschapstraat 1, 1069 WP Amsterdam, on Friday 1 and Saturday 2 January 2027.

## Remaining

- [x] Reuse or create the organisation and speaker.
- [x] Publish the event with the flyer and verify the live page, flyer and calendar feed.

## Scratchpad

- Claude Opus 5.5: The flyer says: both days after maghrib, continuing after isha; Dutch-language; for brothers and sisters. It gives no clock times. It lists YouTube @moskeearrabitha and Facebook @masjidarrabitha as general channels, not as a livestream, so `online` stays unknown.
- Claude Opus 5.5: Organisation already existed (`ae742f0e-6bd9-41d0-8669-adb72495cad1`, address matches the flyer). Speaker was new: created “Ustadh Mohamed Bendaoud” (`920127f4-75c4-4db1-bcbe-ba1e7ce793e6`) with the flyer spelling “Ustaadh Mohamed Bendaoud” as alias, following the existing “Ustadh” naming.
- Claude Opus 5.5: The programme is identical on both days, so published one daily series (key `arrabitha-koranconferentie-schatten-van-de-koran`, `until` 2027-01-02) instead of two one-offs as in 0037. Kind `Lezing`, `afterPrayer` Maghrib, no start time, `spokenLanguages` ["nl"], women and men in person. The description records the continuation after isha. The flyer is the 904 × 1280 JPEG from the user's clipboard, possibly recompressed by the chat.
- Claude Opus 5.5: Verified [the listing](https://majmoo.nl/moskee-arrabitha-al-islamia/een-kennismaking-met-de-schatten-van-de-koran): HTTP 200, speaker, address, Voertaal Nederlands, attendance Ja/Ja/Onbekend, the description, a byte-identical flyer, both dates as date-only entries in `agenda.ics` and the listing on the homepage. The public time line shows “Vrijdag 1 januari 2027 · Dagelijks”; the prayer-relative wording appears only in the description and the WhatsApp draft.
