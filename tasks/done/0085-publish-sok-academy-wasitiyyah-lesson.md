# 0085: List SOK Academy's free Aqeedah al-Wasitiyyah lesson of 30 December

Created by: Claude Opus 5.5
Date: 2026-12-29
Context: [Publishing over HTTP](../../README.md#publishing-over-http), [SOK Academy live series](https://www.sokacademy.com/live), dashboard screenshot supplied by the user

Publish the free online lesson “Aqeedah Al-Wasitiyyah” by Ustadh AbdulAziz al-Haqqan on Wednesday 30 December 2026, 13:30, 52 minutes.

## Remaining

- [x] Create the organisation and speaker.
- [x] Publish the lesson and verify the page and calendar feed.

## Scratchpad

- Claude Opus 5.5: The screenshot (SOK dashboard card) gives Wed 30 Dec · 13:30, 52 min, teacher Ustadh AbdulAziz al-Haqqan, free, possible Q&A, join opens 15 minutes before. The public page says the free series has 2–3 lessons a week with times only in the logged-in dashboard, so only this lesson is listed. The user confirmed the 13:30 was shown in Dutch time.
- Claude Opus 5.5: Neither existed. Created organisation “SOK Academy” (`213687e6-300a-4e86-aa6d-0be58731f0ff`, slug `sok-academy`) with the user-supplied socials (website, YouTube, TikTok, Instagram, X) and speaker “Ustadh AbdulAziz al-Haqqan” (`19647178-b9b1-4ae4-96a9-d8140eeafa58`).
- Claude Opus 5.5: Published one-off `sok-academy-wasitiyyah-2026-12-30`: Les, 13:30–14:22 Europe/Amsterdam, Voertaal Engels (the course page and card are English), online only (in-person both Nee), livestream “SOK Academy (gratis account)” → https://www.sokacademy.com/live, which the user expects to host the broadcast; joining needs a free account. Dutch description with the book, teacher, Q&A and join details. No flyer.
- Claude Opus 5.5: Verified https://majmoo.nl/sok-academy/aqeedah-al-wasitiyyah (200): “Woensdag 30 december 2026 13:30 – 14:22 uur (Nederlandse tijd)”, Voertaal Engels, attendance Nee/Nee/Ja with the link, speaker; `agenda.ics` has 12:30Z–13:22Z; it is on the homepage.
- Claude Opus 5.5: The user then reported the series is weekly on Monday, Tuesday, Wednesday and Thursday until 29 March, and confirmed all four days are 13:30 Dutch time, 52 minutes. Published four weekly series `sok-academy-wasitiyyah-{maandag,dinsdag,woensdag,donderdag}`, titled “Aqeedah al-Wasitiyyah (<dag>)” so each slug is clean, starting 2027-01-04, 2027-01-05, 2026-12-30 and 2026-12-31, 13:30–14:22, `until` 2027-03-29, with the same details and a description mentioning the four weekdays. Then silently withdrew the one-off (revision 1 → 2). Verified: the old URL returns 404; all four series pages return 200 with “Wekelijks op …” and the right first date; the homepage shows one entry per day; `agenda.ics` has 50 entries from 30 December to 25 March. Monday 29 March is missing only because the subscription feed looks 90 days ahead (`subscriptionOccurrences`); it appears from 30 December on its own.
