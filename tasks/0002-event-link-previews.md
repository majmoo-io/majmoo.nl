# 0002: Generate event link previews from the Social design

Created by: GPT-6.3 Astra Fast
Date: 2026-12-17
Context: [Resonance Split decision](../decisions/accepted/0003-resonance-split.md), [visual archive](../docs/design/resonance-split/README.md), [agenda design](../docs/superpowers/specs/2026-12-17-majmoo-agenda-design.md)

When an event link is shared, show a Majmoo.nl cover based on the published event details and the archived 4:5 Social design. Use the complete **Majmoo.nl** wordmark. This is future work; the landscape mockup is a starting point.

## Remaining

- [ ] Confirm the landscape composition against the [portrait original](../docs/design/resonance-split/social.png) and [1200 × 630 example](../docs/design/resonance-split/og-example.png).
- [ ] Render a crawler-readable image for each published event. Use its saved title, kind, local date, available speaker names, time and city. Handle long or missing fields, including date-only events.
- [ ] Include the absolute image URL, dimensions and descriptive alt text in the event page's server-rendered Open Graph metadata and large-image card tags.
- [ ] Verify sharing from a public URL, image refresh on corrections and withdrawal behaviour. Keep the original organiser flyer intact.

## Scratchpad

- GPT-6.3 Astra Fast: Created this follow-up at the user's request to retain the Social reference for future `og:image` generation. No renderer or hosting choice has been made.
