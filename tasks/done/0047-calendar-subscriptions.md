# 0047: Calendar subscriptions

Created by: GPT-6.3 Astra Fast
Date: 2026-12-20
Context: [Product](../../PRODUCT.md), [Calendar export](../../src/catalog/calendar.ts), [Agenda listings](../../src/server/public-events.ts)

Let visitors subscribe to the full upcoming Majmoo.nl agenda from their own calendar app.

## Remaining

- [x] Check how visitors save a date today and how the agenda handles recurring lessons.
- [x] Clarify what subscribers want to follow.
- [x] Agree on the recurring date window and its exceptions.
- [x] Compare approaches and agree on the scope with the user.
- [x] Write the short design and record the agreed scope.
- [x] Check the branch, file scope and links for the design commit.
- [x] Check how visitors subscribe in Apple Agenda, Google Agenda and Outlook.
- [x] Inspect the current agenda header, filters and single-date action on mobile and desktop.
- [x] Review the Dutch subscription choices, feedback, accessibility and fallback instructions.
- [x] Compare an interactive compact menu and inline guide in the visual companion.
- [x] Verify both mockups with keyboard, filters and phone and desktop layouts.
- [x] Get the user's preference and reflect the selected interaction in the design.
- [x] Show the compact menu with a read-only link field and copy icon.
- [x] Check selection, keyboard use, copy feedback and the fallback at phone and desktop sizes.
- [x] Get approval of the subscription controls and feed behaviour.
- [x] Plan implementation and verification after design approval.
- [x] Test and implement the full calendar feed.
- [x] Test and implement the compact subscription menu.
- [x] Check the standalone build, responsive UI, clipboard and calendar parsing.
- [x] Check touch selection in WebKit and Chromium with the clipboard unavailable.
- [x] Verify manual copy guidance remains visible with enlarged text.
- [x] Verify empty feed conformance, safe text, line folding memory and stable timestamps.
- [x] Check focus restoration when closing in WebKit.
- [x] Review the branch and verify any fixes.
- [x] Merge into main locally and verify.

## Scratchpad

- GPT-6.3 Astra Fast: “Zet in agenda” saves one occurrence to Google Agenda or an iCalendar file. The agenda lists each series once and the event page shows up to four upcoming dates. The existing export gives each occurrence a stable ID even if its date changes.
- GPT-6.3 Astra Fast: The user wants visitors to discover available lessons and lectures while looking at their own calendar. Whether visitors should be able to narrow a subscription by city or language is still open.
- GPT-6.3 Astra Fast: The user chose one subscription to the entire agenda for v1. City, language and search filters do not narrow it. The current reader caps upcoming dates at four per series. The underlying schedule supports date ranges, breaks, moves and confirmation deadlines.
- GPT-6.3 Astra Fast: The user chose a [rolling 90 days](../../decisions/accepted/0011-calendar-subscription-window.md) for series and the proposal keeps all upcoming one-offs. Drafted the [short design](../../docs/superpowers/specs/2026-12-20-calendar-subscriptions-design.md) on `ai/calendar-subscriptions` from current `main`. The two earlier publishing records are unrelated and stay outside this commit.
- GPT-6.3 Astra Fast: Verified all eight local references across the three records and checked that no application files changed. The subscription controls, precise day boundaries and refresh behaviour await design approval.
- GPT-6.3 Astra Fast: The user requested a UX review before approval. [Apple](https://support.apple.com/nl-nl/guide/iphone/iph3d1110d4/ios) supports opening a subscription link. [Google](https://support.google.com/calendar/answer/37100?hl=nl) requires a computer browser for setup. [Outlook](https://support.microsoft.com/nl-nl/outlook/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web) distinguishes subscribing via the web from importing a file and warns that updates can take more than a day.
- GPT-6.3 Astra Fast: Inspected the live agenda in Chromium at 320, 375, 390, 768, 901, 1280 and 1920px. At 320px the gap between Agenda and search measures 119px. Checked a filtered result, an empty result without JavaScript and keyboard focus returning to Zet in agenda on Escape. Revised the proposed menu to name each app and give setup instructions where needed. These checks cover the existing site and provider guidance. The subscription UI and feed are still awaiting approval.
- GPT-6.3 Astra Fast: The user chose to see mockups. Started a local visual companion in `.superpowers/brainstorm/12071-1797806023/` and captured the public agenda, styles, artwork and font for the comparison. Calendar and clipboard actions will be simulated.
- GPT-6.3 Astra Fast: Compared `calendar-subscriptions.html` in the companion. A replaces the list of apps with instructions and a back button. B expands instructions within the page, pushing the agenda down. Recommend A to keep the listings in place. Chromium checks passed for both at 320, 390 and 1232px: language filter retained, scope notice, Google and Outlook instructions, simulated copy, Escape, focus return and reopening. The local preview does not exercise external calendars or write to the clipboard. Awaiting a layout preference and design approval.
- GPT-6.3 Astra Fast: The user chose A, the compact menu, and asked to try the URL in an input with just a copy icon. Updated the proposed design to keep the link selectable and the button accessible by name.
- GPT-6.3 Astra Fast: `calendar-link-field.html` opens directly to Google Agenda in the local companion. Chromium at 320, 375, 390 and 1232px showed the full URL and a 44px square button. Verified selection, keyboard activation, checkmark and live status, simulated denial with manual selection, back and Escape. Touch emulation at 320px selected the entire link for all four providers. Clipboard writes and calendar launches remain simulated. No product files changed.
- GPT-6.3 Astra Fast: User approved the revised mockup and requested implementation. Wrote the [plan](../../docs/superpowers/plans/2026-12-20-calendar-subscriptions.md). All 122 baseline unit tests passed. Docker Desktop is unavailable and both local test ports were closed. The previous preview task used temporary PostgreSQL 18 and S3rver outside the repo.
- GPT-6.3 Astra Fast: Nine unit tests failed for missing calendar functions and Chromium received 404 for `/agenda.ics`. Added bounded recurring dates, a published listing projection, shared UID and iCalendar formatting, and the subscription route. All 131 unit tests passed. Astro check, build and three standalone HTTP tests passed with temporary PostgreSQL, including a moved and cancelled lesson, withdrawal and a simulated database outage.
- GPT-6.3 Astra Fast: Four browser tests failed for the missing subscription button. Added Abonneren beside search, a native popover, setup instructions, a selectable field, copy feedback and a no-script fallback. All 97 standalone Playwright tests passed, including clipboard readback and denial. A separate local ical.js and screenshot check stopped before reporting any results. Investigating the temporary PostgreSQL startup.
- GPT-6.3 Astra Fast: Shortened a 111-byte temporary database socket path to fit macOS's 103-byte limit. The independent ical.js check parsed the empty feed, 13 weekly lessons and 12 after a move and cancellation, preserving the moved UID and advancing its sequence. Chromium showed the panel at (0, 0) despite passing the visibility test. Reproduced in Playwright and confirmed that explicitly enabling the implicit anchor positions it below the trigger.
- GPT-6.3 Astra Fast: The corrected popover fit seven widths from 320 to 1920px. Enlarging text to at least 24px at 320px made the existing period links overflow by 23px even with the subscription removed. Reproduced in a regression test and allowed those links to wrap when needed.
- GPT-6.3 Astra Fast: The independent inspection now passes with zero browser errors and no horizontal overflow at enlarged sizes. All 131 unit tests passed, Astro check reported no diagnostics and the build succeeded. Playwright passed 97 development tests (the standalone-only outage test skipped) and 98 standalone tests. Verified the subscription URL, keyboard, clipboard, manual fallback and no-script setup in Chromium. Apple Calendar, Google Calendar and Outlook subscriptions were not tested in live accounts because the endpoint is local to this branch.
- GPT-6.3 Astra Fast: Touch emulation in Chromium kept the full URL selected and the original scroll and filter state for Google Agenda, Outlook and Andere agenda. WebKit 27.2 showed the same panels but collapsed the selection after a tap. Tracing focus, click and selectionchange showed the selection changing from 0:28 to 0:0 after click.
- GPT-6.3 Astra Fast: User requested a local merge after verification. Review of `bca3719..fcff727` raised five issues. RFC 5545 requires a component even when empty, excludes control characters from text and defines DTSTAMP without METHOD as revision time. The 900-entry fixture used 99.6 MB extra heap for a 3 MB feed. Test enlarged manual-copy feedback too.
- GPT-6.3 Astra Fast: Schema impact: text search found no SQL routines depending on public.events.revision. Drizzle inserts in publish and updates under the row lock in reviseEvent, including corrections, withdrawals and flyer changes. The public listing query will project the timestamp to the feed. Private receipts use explicit columns. Existing rows need an initial timestamp; default to the migration time. Verify migration on test data, rescheduling and refreshes.
- GPT-6.3 Astra Fast: The empty feed now includes a UTC time zone. Removed invalid controls and switched folding to UTF-8 slices. The 900-entry check used 12.5 MB additional heap. Migration 0013 preserved published and withdrawn test rows and revision numbers on PostgreSQL 18. HTTP tests verified a stored timestamp, correction and unchanged refresh. All 133 unit, 98 development and 99 standalone tests passed, with the standalone outage case skipped in development. Build and Astro check passed.
- GPT-6.3 Astra Fast: CSS alone did not preserve WebKit selection. Selecting on the next frame did. Scrolling the panel to the manual-copy instruction passed the enlarged-text regression in Chromium and WebKit. The additional WebKit run passed five tests but failed the blocked-clipboard test when the close button did not return focus to Abonneren.
- GPT-6.3 Astra Fast: A minimal popover confirmed WebKit leaves focus on the document body when clicking either button. Chromium focuses the buttons. In isolation, restoring focus before closing when focus was in the panel or on the body resolved both click and Escape while leaving outside inputs usable. Added the Escape and search regression check.
- GPT-6.3 Astra Fast: The new Escape test reproduced the failure. Restoring focus before close passed all seven targeted WebKit cases, including outside dismissal. Playwright WebKit does not support granting clipboard-write, so the clipboard readback ran in Chromium. All 133 unit, 99 development (one standalone-only skip) and 100 standalone tests passed. Astro check, build, ical.js and both browser inspections passed. The review findings are resolved.
- GPT-6.3 Astra Fast: On 2026-12-21, fast-forwarded local main from `bca3719` to `6125c2b` and verified identical trees. Repeated the build, Astro check (no diagnostics), 133 unit tests, 100 standalone tests and 99 development tests (one standalone-only skip) on main. The 900-entry check used 12.7 MB additional heap. The user chose local integration only. Production requires migration `0013_event_revision_time` before the new application version. No push, deployment or live calendar account changes.
