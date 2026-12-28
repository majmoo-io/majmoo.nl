# 0083: List the Arrabitha Koranconferentie on 1 and 2 January 2027

Created by: Claude Opus 5.5
Date: 2026-12-28
Context: [Publishing over HTTP](../../README.md#publishing-over-http), flyer supplied by the user, [Arrabitha WhatsApp channel](https://whatsapp.com/channel/0029Va8BbdJ3gvWc6B9edR0K)

Publish the Koranconferentie “Een kennismaking met de schatten van de Koran” by Ustaadh Mohamed Bendaoud at Moskee Arrabitha Al-Islamia, Waterschapstraat 1, 1069 WP Amsterdam, on Friday 1 and Saturday 2 January 2027.

## Remaining

- [x] Reuse or create the organisation and speaker.
- [x] Publish the event with the flyer and verify the live page, flyer and calendar feed.

## Scratchpad

- Claude Opus 5.5: The flyer says: both days after maghrib, continuing after isha; Dutch-language; for brothers and sisters. It gives no clock times. It lists YouTube @moskeearrabitha and Facebook @masjidarrabitha as general channels, not as a livestream, so `online` stays unknown.
- Claude Opus 5.5: Organisation already existed (`ae742f0e-6bd9-41d0-8669-adb72495cad1`, address matches the flyer). Speaker was new: created “Ustadh Mohamed Bendaoud” (`920127f4-75c4-4db1-bcbe-ba1e7ce793e6`) with the flyer spelling “Ustaadh Mohamed Bendaoud” as alias, following the existing “Ustadh” naming.
- Claude Opus 5.5: The programme is identical on both days, so published one daily series (key `arrabitha-koranconferentie-schatten-van-de-koran`, `until` 2027-01-02) instead of two one-offs as in 0037. Kind `Lezing`, `afterPrayer` Maghrib, no start time, `spokenLanguages` ["nl"], women and men in person. The description records the continuation after isha. The flyer is the 904 × 1280 JPEG from the user's clipboard, possibly recompressed by the chat.
- Claude Opus 5.5: Verified [the listing](https://majmoo.nl/moskee-arrabitha-al-islamia/een-kennismaking-met-de-schatten-van-de-koran): HTTP 200, speaker, address, Voertaal Nederlands, attendance Ja/Ja/Onbekend, the description, a byte-identical flyer, both dates as date-only entries in `agenda.ics` and the listing on the homepage. The public time line shows “Vrijdag 1 januari 2027 · Dagelijks”; the prayer-relative wording appears only in the description and the WhatsApp draft.
- Claude Opus 5.5: The user then shared the organiser's WhatsApp channel post, which says “Live via” youtube.com/@moskeearrabitha and facebook.com/MasjidArrabitha. Set `online: true` with those two livestreams (revision 3) and resubmitted the organiser so the new link snapshot applies. Added the WhatsApp channel to the organisation's `socials` (full list kept: YouTube, Facebook, WhatsApp-kanaal, Website). Verified on the live page: “Online te volgen: Ja” with YouTube and Facebook, the WhatsApp-kanaal link, and “Volgende lessen: Zaterdag 2 januari 2027”.
- Claude Opus 5.5: The user found “Dagelijks” odd for a two-day event and asked to split it. Published two one-offs first, `arrabitha-koranconferentie-2027-dag-1` and `-dag-2`, titled “Een kennismaking met de schatten van de Koran (dag 1)” / “(dag 2)”, each with the same details, livestreams and flyer and a per-day description. Then withdrew the series silently with a plain DELETE (revision 3 → 4, no cancellation notice). Verified: the old series URL returns 404; [dag 1](https://majmoo.nl/moskee-arrabitha-al-islamia/een-kennismaking-met-de-schatten-van-de-koran-dag-1) and [dag 2](https://majmoo.nl/moskee-arrabitha-al-islamia/een-kennismaking-met-de-schatten-van-de-koran-dag-2) return 200 with “Vrijdag/Zaterdag … januari 2027”, Online te volgen Ja and the speaker; both are in `agenda.ics` and on the homepage once each. Anyone who already saved the series in a calendar keeps that copy.
- Claude Opus 5.5: The user asked to derive the start from the mosque's own [prayer timetable](https://www.rabita.nl/gebedstijden/), rounded down to 5 minutes. The page embeds a yearly table (`DATA` keyed `day-month`): Maghrib is 16:40 on 1 January and 16:41 on 2 January, so both days got `startTime` 16:40 (revision 3 each), keeping `afterPrayer` Maghrib. Verified: both pages show “16:40 uur” and `agenda.ics` now has timed entries at 15:40Z (16:40 CET) instead of date-only ones.
