# 0041: Add a Majmoo.nl favicon

Created by: GPT-6.2 Sol Fast
Date: 2026-12-20
Context: [Shared site layout](../../src/layouts/Site.astro), [Majmoo.nl rosette](../../public/brand/majmoo-mark.svg)

Use the existing mint rosette on the site's dark background for a favicon that stays visible on light and dark browser tabs. Declare the scalable SVG and the standard ICO fallback in the shared layout.

## Remaining

- [x] Prove the current site lacks the favicon, add both assets and verify them in the built app.
- [x] Roll out the tested image to production and verify the live pages and icon responses.

## Scratchpad

- GPT-6.2 Sol Fast: The live homepage has no icon links, and `/favicon.ico` returns 404. The existing rosette is already shipped under `/brand/majmoo-mark.svg`.
- GPT-6.2 Sol Fast: Added the SVG and a 16/32/48 px ICO fallback to the shared layout. Checked the icon at 16 px on light and dark backgrounds, and passed the targeted Playwright test against the built app. Pushed `cbbd4e4` to `main`; the [Docker release](https://github.com/majmoo-io/majmoo.nl/actions/runs/50596815508) builds and publishes the tested image.
- GPT-6.2 Sol Fast: The current deployment was healthy. The earlier live `/favicon.ico` 404 came from Cloudflare with a cache policy, so verify the exact public URL after rollout.
- GPT-6.2 Sol Fast: All 87 Playwright tests passed against the built app. Verified the deployed commit against the public key in Flux and rendered the baseline while awaiting the new image.
- GPT-6.2 Sol Fast: The local preview returned 503 with the default database connection. Restarting with the isolated Playwright environment made the homepage and SVG respond successfully in Chromium.
- GPT-6.2 Sol Fast: Docker CI and publication passed. Both Linux images report `cbbd4e4`, and the published index matches the CI digest. The render changed only the agenda image and passed server-side dry run. Flux verified and applied the signed commit, and the new deployment became ready.
- GPT-6.2 Sol Fast: Verified both icon declarations on the live homepage, archive and a conference page in Chromium. `/favicon.svg` and `/favicon.ico` both return HTTP 200 with the expected media types and exact release asset bytes.
