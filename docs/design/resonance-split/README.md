# Majmoo.nl · Resonance Split

**Selected 17 December 2026** · [Decision 0003](../../../decisions/accepted/0003-resonance-split.md) · [First-release design](../../superpowers/specs/2026-12-17-majmoo-agenda-design.md)

Use this folder as the visual reference for Majmoo.nl. Everything here works independently of the brainstorming server. The events, speakers and venues in these examples are fictional.

## Agenda

The selected desktop layout pairs a sticky illustrated panel with a single scrolling agenda. Below the wordmark, “Islamitische lessen en lezingen” sits in the open sky. The moon, mosque and path stay visible. The small rosette belongs to the wordmark.

![Desktop agenda with the moonlit scene on the left and dated events on the right](agenda-desktop.png)

At 900px and below, the panel becomes a shallow landscape above the agenda. Keep the time column, title and speaker legible. Preserve the “Agenda” heading and period switch.

![Mobile agenda with the scene above the list](agenda-mobile.png)

## Event graphics

**Social is the source reference.** Both examples use the same event. Keep the illustration separate from the text so that the layout can change with the image format.

| Original Social · 1080 × 1350 | Proposed Open Graph · 1200 × 630 |
| --- | --- |
| [![Portrait announcement for De rust van het gebed](social.png)](social.png) | [![Landscape link preview for the same event](og-example.png)](og-example.png) |

The portrait puts the logo and event kind above the illustration, then the title, speaker and practical details below it. The landscape example moves the illustration to the left and stacks the same information on the right. Cropping the portrait to fit would cut off the event details.

**To edit the examples:** open [covers.html](covers.html) locally for the wide cover, or [covers.html#social](covers.html#social) for the portrait. Both use the same sample text in the `<article>`. For a 1× export, capture the article at the dimensions above after the font and images load.

**For `og:image` generation:** see [task 0002](../../../tasks/done/0002-event-link-previews.md) and the [preview design](../../superpowers/specs/2026-12-20-link-previews-design.md). The live cards use the full width for text. The illustrated example is a design study. Organiser flyers are separate originals.

## Reusable assets

- [Moonrise illustration](moonrise.svg) — original SVG. For the portrait desktop panel, use `object-fit: cover` and `object-position: 89% bottom`. Keep the bright moon clear of the type when changing the crop.
- [Majmoo.nl mark](majmoo-mark.svg) — mint rosette. Pair with “Majmoo.nl” in Manrope 700, tracking `-0.035em`. Keep `.nl` in the same style. The footer web address is lowercase `majmoo.nl`.
- [Manrope variable, Latin](manrope-latin.woff2) — the study's font from [Fontsource](https://fontsource.org/fonts/manrope), with its [SIL Open Font License](OFL.txt). Use a suitable fallback for scripts outside this subset.

| Role | Colour |
| --- | --- |
| Background | `#101210` |
| Titles and primary text | `#EEF1EB` |
| Supporting text | `#A3A8A2` |
| Date rules and dividers | `#343934` |
| Times, active period, mark and Social speaker | `#BEF4C9` |
| Text on mint | `#152218` |
