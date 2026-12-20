# 0031: Add Dr. Mesut Süzen Hocamızın Dersleri to production

Created by: GPT-6.2 Sol Fast
Date: 2026-12-19
Context: [Publishing over HTTP](../../README.md#publishing-over-http)

Register Dr. Mesut Süzen Hocamızın Dersleri on majmoo.nl with its [YouTube](https://www.youtube.com/@MesutSuzenHocaDersleri) and [Telegram](https://t.me/mesutsuzenhoca) links. No address was supplied.

## Remaining

- [x] Check the production catalogue for a matching organisation.
- [x] Wait for production publishing and recovery checks.
- [x] Save the organisation and verify the resulting production record.

## Scratchpad

- GPT-6.2 Sol Fast: Confirmed that the organisation API accepts labelled HTTPS links and optional address fields. The production route responds with 401 without a publishing credential. The repository's local environment targets loopback.
- GPT-6.2 Sol Fast: Confirmed the production deployment was ready. The first container check failed because the Node path differed from the Dockerfile. The corrected check confirmed publishing was deferred pending database and flyer recovery checks.
- GPT-6.2 Sol Fast: A read-only catalogue lookup found no match by name, alias or social link. The owner authorised the prerequisite recovery checks and rollout.
- GPT-6.2 Sol Fast: The built app passed three isolated Playwright checks for organisation socials, original flyer publication and withdrawal, and multipart authentication.
- GPT-6.2 Sol Fast: Tested an encrypted backup in isolation. Restoring it recovered the earlier event revision and served the original PDF with matching bytes and content type. Publishing stayed disabled until the production restore check also passed.
- GPT-6.2 Sol Fast: Created the organisation through the production publishing API. A separate authenticated HTTPS lookup returned exactly one organisation with the requested name, both links and null address, postcode and city. Public `/` returned 200; anonymous publishing returned 401.
