# Majmoo.nl link previews

When someone pastes a Majmoo.nl link into a chat, show the full lesson title where possible and identify its speakers and organisers. The user chose full previews for event pages, the agenda and the archive, then requested the full width for text after seeing the illustrated version.

## Approaches

The [illustrated version](../../design/resonance-split/og-example.png) allowed only 606 pixels for the title. Use one full-width typographic layout for all three page types. After seeing the undated series example, the user chose the same date, time and location treatment for every event. The image URL changes when the displayed lesson changes.

## Design and behaviour

- Keep the rosette, full Majmoo.nl wordmark and kind. Place the prominent title above mint speakers and a separate organiser line. Retain the capital M in the bottom-right Majmoo.nl. Omit missing fields. Keep the illustration on the website and the original organiser flyers separate.
- Use plain organiser names without a label. Show the displayed Dutch date, available time and place for one-offs, active series and dated archive links. Use the same location order as the agenda: city, venue, street address, postal code. Use Online for online-only events and whenever no place is supplied. When no lesson is confirmed, show just the place below the rule and leave out the obsolete schedule and status message. Co-organisers share the primary canonical. The agenda and archive have distinct titles and covers independent of filters.
- Include the title, a compact description starting with practical details, canonical URL, absolute 1200 × 630 JPEG URL and image alternative in server-rendered Open Graph and large-image card metadata. Chat apps can display the text even when the image is small.
- Implementation choice: render on demand inside Astro from bundled artwork and fonts. Version the image URL by visible content and design revision. Check publication and version before returning any cached image. No external rendering service, publisher changes or new storage. Third-party apps may retain a previous preview until they fetch the link again.
- Verify metadata without JavaScript, the actual images at chat size, long and multilingual text, missing fields, repeat dates, changed image URLs, and 404s after withdrawal.
