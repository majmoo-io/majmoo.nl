# 0027: Show livestream links on the sample lessons

Created by: GPT-6.3 Astra Fast
Date: 2026-12-19
Context: [Preview servers](../done/0026-preview-styles.md), [livestreams](../done/0025-livestream-links.md)

Make the direct livestream links visible on the online and hybrid placeholder lessons on port 4336.

## Remaining

- [x] Reproduce the missing links in Chromium and compare with the stored samples.
- [x] Supply illustrative platform destinations for each online sample using the existing publishing logic.
- [x] Check the actual links on desktop and phone, including the offline control, and close.

## Scratchpad

- GPT-6.3 Astra Fast: All four online samples showed Ja and zero links on the running reader. Their pre-feature data migrated to empty lists. The fifth sample is offline. Port 4335 contains no online examples. Use only `majmoo_test.preview_0026_4336` and the existing sample URLs.
- GPT-6.3 Astra Fast: Checked the local schema, four online keys, publication states, revisions and empty lists. Applied validated corrections via `correct` to those four preview records. The fictional lessons now use platform homepages; Arabisch voor beginners shows YouTube, Telegram and Mixlr.
- GPT-6.3 Astra Fast: Chromium passed all 10 checks on port 4336 at 390px (JavaScript disabled) and 1366px. Confirmed the ordered labels, destinations, visible 44px targets, offline control and zero console or network errors. Inspected both captures under `.impeccable/review/preview-0027/`. `git diff --check` passed.
