# Majmoo.nl link previews

When someone pastes a Majmoo.nl link into a chat, a reader should be able to identify the event, when it happens and where to attend. The user chose full previews for event pages, the agenda and the archive using the [landscape design](../../design/resonance-split/og-example.png).

## Approaches

Event-only previews leave the links to the two lists without covers. A common illustration with different text would be simpler to produce, but it would lose the event information in large images. Use one reusable layout populated from each page, with a matching cover for each list.

## Design and behaviour

- Keep the moonlit mosque on the left. On the right place the full Majmoo.nl wordmark and kind above a prominent title and mint speakers. Keep the Dutch date and time with the city or online label below a rule. Reserve this space even for a long title. Leave absent facts out. Keep organiser flyers separate.
- Use the public page's effective lesson, including corrections and Dutch time conversions. A series shows its next confirmed date or the same status message as its page. Dated archive links retain that occurrence. Co-organisers share the primary canonical. The agenda and archive have distinct titles and covers independent of filters.
- Include the title, a compact description starting with practical details, canonical URL, absolute 1200 × 630 JPEG URL and image alternative in server-rendered Open Graph and large-image card metadata. Chat apps can display the text even when the image is small.
- Implementation choice: render on demand inside Astro from bundled artwork and fonts. Version the image URL by visible content and design revision. Check publication and version before returning any cached image. No external rendering service, publisher changes or new storage. Third-party apps may retain a previous preview until they fetch the link again.
- Verify metadata without JavaScript, the actual images at chat size, long and multilingual text, missing fields, repeat dates, changed image URLs, and 404s after withdrawal.
