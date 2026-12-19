# 0004: Harden agenda browser checks and clarify the receipt example

Created by: GPT-6.3 Astra Fast
Date: 2026-12-18
Context: [Readable links design](../../docs/superpowers/specs/2026-12-17-readable-agenda-links-design.md)

Optional improvements identified during the final navigation review.

## Remaining

- [x] Use a fresh unknown UUID instead of the publishable `/agenda/onbekend` path in `tests/agenda.spec.ts`.
- [ ] Make the slow-font test in `tests/shell.spec.ts` wait through the optional display window before measuring fallback text. First contentful paint may come from another element.
- [x] Match the README sample receipt to its generated `Avondles $key` title by showing `/de-bron/avondles-<key>`.

## Scratchpad

- GPT-6.3 Astra Fast: Verified the three review observations in the tests and README. All functional checks passed on both server modes.
- GPT-6.3 Astra Fast: The route and receipt updates for co-organisers also addressed the 404 fixture and generated title. Verified both server modes and ran the README example against the test resources. The independent slow-font test improvement remains open.
