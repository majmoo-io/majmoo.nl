# 0035: Add Masjid Al Imaan and publish Winterdawrah

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Publishing over HTTP](../../README.md#publishing-over-http), [organiser website](https://stichting-al-imaan.nl/)

Add Masjid Al Imaan and publish the advertised Winterdawrah on 2 and 3 January 2027 at Jekerstraat 86, Amsterdam.

## Remaining

- [x] Check for an existing organisation, add it if needed and verify its record.
- [x] Publish and verify the listing for both dates.
- [x] Attach the supplied flyer and verify it is available publicly.

## Scratchpad

- GPT-6.2 Sol Fast: The flyer confirms both dates, the address, in-person attendance for men and women, and that the programme will follow in the WhatsApp community. The organiser website confirms postcode 1078 MG and links to the community. The flyer gives no times, speakers, spoken language or remote attendance details.
- GPT-6.2 Sol Fast: No matching organisation was in production. POST returned 201; a separate lookup confirmed the new record with the foundation name as an alias, the Amsterdam address, the official site and the WhatsApp community.
- GPT-6.2 Sol Fast: The publishing API requires a clock time for an end date. Use a single listing with two untimed occurrences, ending on 3 January, so both announced dates are represented without inventing a time.
- GPT-6.2 Sol Fast: One publication POST returned HTTP 200 after finding no duplicate. Separate lookups for 2 and 3 January confirmed both occurrences under the same listing at revision 1. Confirmed the attached flyer was a JPEG.
- GPT-6.2 Sol Fast: Attached the original 1080 × 1440 JPEG at revision 2. A public GET returned HTTP 200 and matched the original bytes exactly.
- GPT-6.2 Sol Fast: The [public listing](https://majmoo.nl/masjid-al-imaan/winterdawrah) and Amsterdam agenda returned HTTP 200 and showed the expected dates and details. A calendar check without the series occurrence parameter returned 404; both download links from the listing returned 200 and contained the corresponding untimed dates.
