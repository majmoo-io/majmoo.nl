# 0044: Events with a known start and unknown end time

Created by: GPT-6.2 Sol Fast
Date: 2026-12-19
Context: [Schedule rules](../../src/catalog/schedule.ts), [event detail](../../src/components/EventDetail.astro), [calendar exports](../../src/catalog/calendar.ts)

The user tried the existing start-only event workflow and decided no feature change was needed.

## Remaining

- [x] Identify the workflow in question: adding a start-only event to a personal calendar.
- [x] Publish a start-only demo event in local development and check both calendar options.

## Scratchpad

- GPT-6.2 Sol Fast: Created the task. The private API already accepts a start without an end. The agenda and detail show the start, the event moves to the archive when the organiser's local date ends, and the calendar export does not use this cutoff as a duration. Schedule and calendar unit tests cover start-only events.
- GPT-6.2 Sol Fast: Ran `npm test -- tests/schedule.test.ts tests/calendar.test.ts`; all 36 tests passed, including source-zone expiry and start-only calendar exports.
- GPT-6.2 Sol Fast: Followed the “Zet in agenda” actions. The `.ics` download omits `DTEND`, which RFC 5545 allows for timed events. The Google Agenda draft link supplies the start instant twice; Google's documentation shows both timestamps but does not describe equal start and end values. The generated link is covered by tests, but saving it in Google Calendar was not verified. Proposed adding “Eindtijd onbekend” to exported calendar descriptions.
- GPT-6.2 Sol Fast: The initial API probe returned 404 because another project owned the default port. Found the existing Majmoo.nl dev server, verified its local database target, and published a local demo. The private readback confirmed 19:30 on 20 December with null end date and time.
- GPT-6.2 Sol Fast: Playwright CLI could not find Google Chrome; used the project's bundled Chromium. Verified the public agenda row and detail, both calendar choices, and the `.ics` download with a timed start and no `DTEND`. The Google link sent equal start and end times and reached Google's sign-in screen in a clean browser, so the signed-in editor remains unverified. No browser errors or failed local requests.
- GPT-6.2 Sol Fast: The user was happy with the existing behavior and dropped the proposed export note and its verification. No application changes were made.
