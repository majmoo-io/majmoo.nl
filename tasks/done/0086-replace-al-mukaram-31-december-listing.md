# 0086: Replace Masjid Al-Mukaram's 31 December listing with the four lessons

Created by: Claude Opus 5.5
Date: 2026-12-30
Context: [Publishing over HTTP](../../README.md#publishing-over-http), [0037](0037-publish-masjid-al-mukaram-conference.md), flyer and announcement supplied by the user

The placeholder “Conferentie (Dag 3)” on 31 December had no programme. The organiser's flyer for day 4 of “Een reis door de verzen van de Qur’aan” lists four lessons by Shaykh Jār Allāh az-Zahrānī. The user asked to delete the placeholder and publish anew.

## Remaining

- [x] Publish the four lessons with the flyer.
- [x] Withdraw the placeholder and verify.

## Scratchpad

- Claude Opus 5.5: Flyer: 13:00–14:30 Soerah al-Baqarah, 14:45–16:15 Āyat al-Kursī, 17:00–18:30 Soerah Yūsuf, 19:00–20:30 Soerah Luqmān; also a 20-minute kalimah after Fajr (not listed). Announcement: brothers and sisters, live Dutch translation, live via YouTube @Masjidalmukaram, Facebook MasjidAlMukaram and masjidalmukaram.mixlr.com.
- Claude Opus 5.5: Following the per-lesson split used for 28 and 29 December, published four one-offs `masjid-al-mukaram-2026-12-31-{al-baqarah,ayat-al-kursi,yusuf,luqman}`: kind Les, exact times, `spokenLanguages` ["ar","nl"], `translationCredit` “Met live Nederlandse vertaling.”, attendance Ja/Ja/Ja with the three livestreams, the mosque address, “Les n van 4 …” descriptions and the flyer. Added the flyer spelling “Shaykh Jār Allāh az-Zahrānī” as an alias of speaker `bd08185e-…` (“Sheikh Jarallah az-Zahrani”). Silently withdrew `masjid-al-mukaram-conferentie-2026-dag-3` (revision 2 → 3).
- Claude Opus 5.5: Verified: /masjid-al-mukaram/conferentie-dag-3 returns 404; the four pages return 200 with the right times, Voertalen Arabisch en Nederlands and Online Ja (YouTube, Facebook, Mixlr); `agenda.ics` has all four at 12:00Z, 13:45Z, 16:00Z and 18:00Z.
