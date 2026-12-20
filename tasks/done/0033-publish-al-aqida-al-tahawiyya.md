# 0033: Publish the weekly Al-Aqida al-Tahawiyya lesson

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Publishing over HTTP](../../README.md#publishing-over-http), [speaker](0032-add-first-speaker.md), [organiser](0031-add-mesut-suzen-organisation.md)

Publish Al-Aqida al-Tahawiyya as a weekly Thursday lesson in Turkish, taught by Sh Mes’oed Abu Mu’awiyyah and available online only through the organiser’s [Telegram channel](https://t.me/mesutsuzenhoca).

## Remaining

- [x] Establish the first listing date, start time and timezone.
- [x] Check for an existing series, publish through the production API and verify the saved fields.
- [x] Verify the public listing and its next Thursday date.

## Scratchpad

- GPT-6.2 Sol Fast: The [April 13 channel announcement](https://t.me/mesutsuzenhoca/1498) confirms Thursdays and gave 21:30 in Europe and 22:30 in Türkiye during Dutch summer time. The two readings differ in December; use the confirmed clock and timezone rather than assuming either stayed fixed.
- GPT-6.2 Sol Fast: The user confirmed 21:00 Mecca time (`Asia/Riyadh`). Use Thursday 24 December 2026, the next Thursday offered in the schedule question, as the first listing date. No end time or end date was provided.
- GPT-6.2 Sol Fast: The production catalogue had no matching series. One POST returned HTTP 200; an independent read found the active weekly series on 24 December at 21:00 `Asia/Riyadh`, with Turkish, the intended speaker and organiser IDs, and online-only attendance through Telegram.
- GPT-6.2 Sol Fast: Python's HTTP client got a 403 for the public page. The documented `curl` check returned 200 for the [public listing](https://majmoo.nl/dr-mesut-suzen-hocam%C4%B1z%C4%B1n-dersleri/al-aqida-al-tahawiyya) and the Turkish-filtered agenda. The listing shows 19:00 Dutch time on 24 December, the next three Thursdays, both on-site attendance options marked unavailable, and the Telegram link.
