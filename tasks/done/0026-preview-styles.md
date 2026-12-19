# 0026: Restore styles on local sample previews

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Local setup](../../README.md), [site styles](../../src/styles/global.css)

Make the existing sample URLs usable again and keep subsequent application builds from removing the previews' assets.

## Remaining

- [x] Compare the running development server, preview responses and current build.
- [x] Reproduce failures in Chromium on agenda, archive and detail pages and capture network, console and visual evidence.
- [x] Verify a matching, isolated build against both sets of placeholder events.
- [x] Restore both preview ports, recheck the URLs in Chromium, confirm the development data is intact and close.

## Scratchpad

- GPT-6.3 Astra Fast: The development server on 4323 uses inline styles and shows the expected dark background. HTML from 4335 and 4336 references `agenda-path.BCA8TYo-.css` and `agenda-path.CRE_MWO7.css` respectively, both HTTP 404. The shared `dist/client` now contains `agenda-path.C-pXvwDs.css`. The two long-lived Node processes are still serving old HTML. The separate sample schemas in `majmoo_test` are at migrations 0007 and 0008. The 4336 archive also returns 500. Check a current server with its own assets and schema-compatible copies of the samples.
- GPT-6.3 Astra Fast: Chromium via the project's Playwright failed all nine sample pages. The font and artwork also returned 404 even at unchanged paths, consistent with servers retaining the pre-move asset directory. The 4323 control passed. Saved the reproduction at `.superpowers/preview-0026/check.mjs` and captures under `.impeccable/review/preview-0026/before/`.
- GPT-6.3 Astra Fast: Copied the matching server and client bundle into `.superpowers/preview-0026/dist/` and cloned the seven and five examples with their original routes to isolated, current schemas `preview_0026_4335` and `preview_0026_4336` in `majmoo_test`. All ten checks passed on candidate ports including the archive. Inspected desktop agenda and mobile reader captures. Replaced only the two stale sample processes. Local restart command per port: `node --env-file=.env .superpowers/preview-0026/serve.mjs 4335` (or `4336`).
- GPT-6.3 Astra Fast: `node .superpowers/preview-0026/check.mjs after` passed 10/10 on 4323, 4335 and 4336, with the expected font and background, no failed requests or console errors. Captures in `.impeccable/review/preview-0026/after/`. All 12 sample detail URLs returned 200, the development database still has zero events, both preview listeners are loopback-only and `git diff --check` passed.
