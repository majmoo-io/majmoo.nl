# 0050: Check subscription overflow with a vertical scrollbar

Created by: GPT-6.3 Astra Fast
Date: 2026-12-21
Context: [Calendar subscriptions](0047-calendar-subscriptions.md), [failed check](https://github.com/majmoo-io/majmoo.nl/actions/runs/50692676972), [browser test](../../tests/subscription.spec.ts)

Keep the enlarged-text test strict about horizontal overflow when the browser reserves space for a vertical scrollbar.

## Remaining

- [x] Check the failed step, recent runs and the change that introduced the assertion.
- [x] Reproduce the width difference on the subscription page.
- [x] Correct the measurement and prove that real overflow still fails.
- [x] Verify the focused case, browser suites, unit tests, diagnostics and build.
- [x] Reproduce the failure with a reserved gutter and hidden scrollbar, then test the corrected measurement for small overflows.
- [x] Verify the final test with both Chromium scrollbar settings, WebKit and the full suites.

## Scratchpad

- GPT-6.3 Astra Fast: The user reported `Expected: 0`, `Received: -15`. Confirmed in `npm run e2e` at 23:10 UTC on 2026-12-20, Docker job `ci / check` on `22c3713` (Ubuntu 24.04, Node 24.22.3, Chromium 160.0.8195.19). 99 tests passed. The panel and status checks passed before `tests/subscription.spec.ts:127` failed. The previous four runs passed. `fcff727` added this assertion after `bca3719`.
- GPT-6.3 Astra Fast: Hypothesis: `innerWidth` includes the vertical scrollbar. An initial empty CSS probe failed to inject an empty style. With a real 15 px scrollbar in local Chromium, a minimal page measured 320 px for the window and 305 px each for document scroll and client widths. Verify on the actual 320 by 480 page and deliberately disable period link wrapping to test the regression.
- GPT-6.3 Astra Fast: Confirmed a deterministic test bug. On macOS with Node 24.14.1 and the same Chromium version, the standalone test failed twice with a forced 15 px scrollbar: window 320, root scroll and client widths 305, panel overflow 0. Without the gutter all three widths were 320 and the test passed. Both cases showed the manual copy message with no browser or network errors. Changed the assertion to compare both widths on the root element, just as the test does for the panel.
- GPT-6.3 Astra Fast: The corrected test passed twice with the same scrollbar. Temporarily disabling wrapping on `.agenda-tools nav` made it fail with 38 px of overflow (343 minus 305). Removed the diagnostic styles, launch override, logging and screenshot code.
- GPT-6.3 Astra Fast: The final test passed twice with default Chromium settings. Both full browser suites used two workers, isolated PostgreSQL and S3rver: 100 passed on the standalone build, 99 passed in development with one standalone-only skip. All 133 unit tests passed, Astro reported zero diagnostics and the production build succeeded. Application code and CI configuration are unchanged.
- GPT-6.3 Astra Fast: Reopened after [the run on 173bd87](https://github.com/majmoo-io/majmoo.nl/actions/runs/50736614077) still returned -15 from `scrollWidth - clientWidth`. WebKit was missing from the default cache but passed twice using the existing temporary browser directory. The visible scrollbar reproduction missed Chromium's hidden scrollbar behavior. With overlay scrollbars disabled, `scrollbar-gutter: stable` reserved 15 px even while Playwright hid the scrollbar. A minimal page had a root client width of 320 and layout width of 305. A 306 px child allowed 1 px of actual scrolling.
- GPT-6.3 Astra Fast: The first temporary test config resolved the server path inside its own directory. Setting its working directory to the project root and using `--disable-features=OverlayScrollbar` reproduced -15 twice on the actual page with the original CSS. `innerWidth` and root `clientWidth` were 320, while `scrollWidth` and `offsetWidth` were 305. Scrolling to the right stayed at 0. Use the root's `offsetWidth` for the laid-out width.
- GPT-6.3 Astra Fast: The new assertion passed twice with the reserved gutter and hidden scrollbar. Increasing the body width by 1 px and disabling navigation wrapping in separate runs failed the assertion at 1 px and 38 px respectively. Both matched the actual maximum horizontal scroll distance. Removed the temporary instrumentation.
- GPT-6.3 Astra Fast: All 100 standalone browser tests passed both with overlay scrollbars disabled and with default Chromium settings. The focused case passed twice each in WebKit and Chromium with visible scrollbars. Development had 99 passes and one standalone-only skip. The production build, Astro check and all 133 unit tests passed.
- GPT-6.3 Astra Fast: [Run 50741706700](https://github.com/majmoo-io/majmoo.nl/actions/runs/50741706700) on `9ee5e43` stopped before running Playwright. During dependency installation, `packages.microsoft.com` returned HTTP 403 for Ubuntu 24.04's `noble/InRelease` metadata. The previous runner fetched the same file successfully and a direct check returned HTTP 200. GitHub declined a rerun with the read-only CLI account. This record update leaves the test, application, workflow and package versions identical to `9ee5e43`.
