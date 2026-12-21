# 0057: Integrate Umami Cloud pageviews

Created by: GPT-6.2 Sol Fast
Date: 2026-12-21
Context: [Shared layout](../../src/layouts/Site.astro), [Original Umami decision](../../decisions/superseded/0012-use-umami-cloud.md), [Umami tracker configuration](https://docs.umami.is/docs/tracker-configuration)

Wire the supplied Umami Cloud property into the public layout for pageview analytics, without collecting agenda search terms.

## Remaining

- [x] Add the tracker to the shared layout and keep collection disabled until explicitly enabled.
- [x] Verify the production-host and disabled cases and inspect the actual tracker payload in Chromium.

## Scratchpad

- GPT-6.2 Sol Fast: The agenda, archive and listing pages share one Astro layout. The agenda has a free-text query. Umami supports excluding search parameters and fragments and documents transient processing of visitor IPs.
- GPT-6.2 Sol Fast: The first browser run hit an occupied local port. Reran on separate ports against the unchanged build and confirmed that the check failed because the agenda did not render the tracker.
- GPT-6.2 Sol Fast: Astro's standalone adapter does not use arbitrary request hostnames by default. Used Umami's own domain setting instead of changing Astro's trusted hosts.
- GPT-6.2 Sol Fast: Chromium loaded Umami's actual script with collection requests intercepted. It sent one pageview each for the agenda and archive without the synthetic query or fragment, and none on a preview host. With `UMAMI_ENABLED` off the page did not load the script.
- GPT-6.2 Sol Fast: Build and `astro check` passed, as did 133 unit tests. One agenda browser test timed out at the default 30 seconds both with this change and at unchanged HEAD. All 100 browser tests passed with a 60-second timeout. The integration was not deployed or enabled for live visitors.
