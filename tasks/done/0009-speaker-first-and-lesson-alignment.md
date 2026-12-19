# 0009: Put the speaker first and align upcoming lessons

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Event reader](../../src/components/EventDetail.astro), [attendance](../../src/components/Attendance.astro)

Put supplied speaker names first below the event title and type. Keep later dates easy to scan, with attendance shared unless a publisher provides an exception.

## Remaining

- [x] Move the optional speaker section before scheduling and attendance.
- [x] Align the upcoming times and changed answers, with a narrow layout.
- [x] Refresh the ordinary weekly preview and verify both standard and exceptional dates.

## Scratchpad

- GPT-6.3 Astra Fast: Reproduced the screenshot at 390px. Independent flex rows put the times at x=205, 205 and 212; the changed answer started at 191. The preview intentionally set the 2 January online exception. Plan: remove that sample override and align actual exceptions with the times. The initial layout scan reported no findings.
- GPT-6.3 Astra Fast: Before editing, a browser check failed for speaker order, aligned times/answers and shared preview attendance. Moved the optional speaker section below the type, introduced a shared schedule grid with narrow stacking, and removed the fictional online exception from the preview launcher.
- GPT-6.3 Astra Fast: Verified the example at 320–1440px, zero–three speakers, and real overrides from the test DB. The screenshot for 390px showed an avoidable wrap for Donderdag 29 januari 2099 when a short time was shown. Confirmed the column minimum was 1px too wide. Let the times determine the width, with overnight ranges given a full line on smaller screens.
- GPT-6.3 Astra Fast: Final preview check passed without JS at eight widths from 320 to 1440px. All three 390px times start at x=212. Verified actual date exceptions align with times at 390px and desktop; 320px stacks times with dates. Inspected screenshots, including the longer date now on one line. Astro check, build, diff and Impeccable scans clean. 62 unit and 48 built E2E tests passed.
