# 0025: Link to lesson livestreams

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Attendance](../../src/components/Attendance.astro), [reader](../../src/components/EventDetail.astro), [design](../../DESIGN.md)

Let visitors find where a hybrid or online-only lesson is expected to stream, such as YouTube, Telegram or Mixlr, from Online te volgen.

## Remaining

- [x] Check the existing attendance and online-only rules, reader layout and links.
- [x] Confirm whether a lesson can offer multiple stream destinations.
- [x] Check the preview grid on phones with several destinations and long attendance answers.
- [x] Compare clickable reader layouts with realistic desktop and phone examples and confirm the approach.
- [x] Confirm the correction window for livestream links.
- [x] Write the [design](../../docs/superpowers/specs/2026-12-19-livestream-links-design.md), including missing links, recurring dates and past lessons.
- [x] Confirm the design with the owner.
- [x] Write the [implementation plan](../../docs/superpowers/plans/2026-12-19-livestream-links.md).
- [x] Confirm the plan and execution approach.
- [x] Implement and verify publishing, history, migration and the correction contract.
- [x] Implement and verify the reader and responsive layout, and document the feature.
- [x] Address review findings on malformed and invisible labels and accessible link dates.
- [x] Finish checks and close this task.

## Scratchpad

- GPT-6.3 Astra Fast: Created task and reviewed PRODUCT.md, DESIGN.md, Attendance, EventDetail, location and organiser link validation. Online attendance is currently a three-way answer with no destination. The same component shows changes for later dates. Organiser social links are independent of any lesson. Existing online-only lessons use a globe and Dutch time beside the schedule. The owner asked to use UX skills again.
- GPT-6.3 Astra Fast: Owner chose one or more links. A single stream opens directly. For several, compare direct links with a platform chooser based on the existing address and calendar controls. Reusing the running interactive preview with fictional lessons and the existing brand assets.
- GPT-6.3 Astra Fast: Initial preview keyboard, popover and overflow checks passed but screenshots caught broken labels. On a 320px phone the spanning links' max-content width left only 20px for the label versus 176px without them. Bounding the answer column independently of its links restored single-line labels. Added a check for label height.
- GPT-6.3 Astra Fast: The new check failed at 390px. Applied `contain: inline-size` to the spanning link group in the narrow preview. The grid retained its original answer alignment at 320px. Checked both variants with browser interaction, keyboard, 44px targets, wrapped labels and overflow at 320, 390, 768, 1024 and 1440px. Screenshots in `.impeccable/review/livestreams/`. The interactive mock is `livestreams.html` under `.superpowers/brainstorm/47828-1797699488/content/`. Clicking a fictional stream shows its platform and date locally.
- GPT-6.3 Astra Fast: Owner selected A · Directe links. Existing attendance answers and per-date exceptions lock at start, which matters if a destination arrives after the start. A stream-only correction for that lesson could retain the other history safeguards.
- GPT-6.3 Astra Fast: Owner said “Well just never lock it” for stream links. Wrote the short design with link-only corrections at any time on published online lessons, including archived occurrences from ended or stopped series, and independent attendance and language safeguards.
- GPT-6.3 Astra Fast: Owner approved the design and requested implementation. Planned two dependent tasks: publishing, history and corrections, then direct links on the reader. A strict dated PATCH will resolve the actual source date through `onDate` under the revision guard, keeping this independent of ordinary exceptions that replace an entire date's changes.
- GPT-6.3 Astra Fast: Owner chose Native in the current checkout and one independent final review. Baseline 101 unit tests passed on main at 743a57f. Preserve all prior unstaged work and leave the feature uncommitted.
- GPT-6.3 Astra Fast: Added failing validation, recurrence, publishing and migration tests. Observed the unknown livestreams field, missing storage/lookup and rejected archived PATCH. Moved the working baseline to the session temporary directory (`majmoo-0025-before`) because Vitest discovered copies under the ignored workspace. Corrected the pause fixture to include 3 February, before the 6 February cutoff.
- GPT-6.3 Astra Fast: Shared the HTTPS validator with organiser links, added ordered links and inheritance and implemented targeted updates of both upcoming dates and history. All 33 recurrence tests passed. Drizzle 0011 adds only non-null events.livestreams JSONB defaulting to []; applied to local test and development databases. Wired publishing, lookup, reader projection and README examples for both PATCH forms.
- GPT-6.3 Astra Fast: All 38 publishing, migration and reference browser/API tests passed, including retries, corrections after a lesson, revision conflict and withdrawal. TypeScript passed; compared touched files to the pre-feature checkout.
- GPT-6.3 Astra Fast: Three reader tests failed on absent links, including the corrected date of an ended series. Added direct anchors, date comparisons and wrapping styles to Attendance. Documented layout and behaviour in DESIGN.md and PRODUCT.md.
- GPT-6.3 Astra Fast: Three reader tests passed; the first built layout check (six scenarios at five widths) found the answer grid row 34px below the label at desktop widths. The links occupied the explicit first row and automatic placement pushed Ja down by one row. Added an alignment assertion including dates with several attendance changes.
- GPT-6.3 Astra Fast: Reproduced the 34px offset in a minimal grid and in the built-server test. Assigning the answer to row 1 restored the correct alignment. All 106 unit and 84 built-server tests passed, including the regression. TypeScript, Astro checks (63 files), build and whitespace checks passed.
- GPT-6.3 Astra Fast: Local Playwright ran without JavaScript against a temporary test schema; no console or network errors. Verified 6 fixtures at 320, 390, 768, 1024 and 1440px including alignment, 44px targets, wrapping, keyboard activation (intercepted externally bound link), focus and stable artwork on reload. Inspected captures under `.impeccable/review/livestreams/built/`. Closed the QA browser and server, confirmed no QA schemas remain. Sent the feature-only diff from the pre-change baseline for one independent review.
- GPT-6.3 Astra Fast: Independent review passed all five priorities. Checked three additional findings. A lone surrogate passed Zod but PostgreSQL rejected the JSONB with 22P02. Invisible-only labels were accepted. Repeated YouTube links across dates had identical names in a screen reader's link list. Added regressions for these issues, using a Tokyo schedule whose Dutch dates differ.
- GPT-6.3 Astra Fast: Reproduced the 500 instead of 422 and missing dated link names on the built server; all four malformed/invisible unit cases failed before the fix. Required well-formed text and a visible character in labels. Used the displayed Dutch day and year in each link's accessible name.
- GPT-6.3 Astra Fast: All review findings addressed. Seven multilingual and supplementary-character labels were preserved. Final verification: 110/110 unit tests, 84/84 built-server Playwright tests including fresh and populated migrations, TypeScript, Astro checks (63 files, zero diagnostics), production build and `git diff --check` passed. The 30 final built-page checks passed without console, network or layout errors. Tested destination navigation locally; the announced channel may exist before the broadcast. The working tree stays unstaged and uncommitted on `main`, as requested.
