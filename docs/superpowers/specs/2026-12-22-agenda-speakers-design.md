# Compact speaker names in the Majmoo.nl agenda

Visitors often decide to attend based on who is teaching. Show every teacher in the supplied order directly under the title, even on a phone.

## Approaches

The owner chose **Compact**. One teacher per line made names easy to scan but took too much space. Two columns reduced the height on desktop but left gaps. Compact fits the five El Hijra speakers in two lines on a wide desktop and four at 375px in the preview.

## Design

- In upcoming and archived rows, use slightly brighter, heavier names than the venue. Soften a leading “Sheikh” or “Ustadh”. Keep the supplied spelling and show other names in full. Retain the subdued appearance of cancelled rows.
- Put a small muted dot between names on the same line. Let names use the space beneath the arrow. Move a whole name to the next line when needed. If a name exceeds the available width, let it wrap without clipping. Keep the honorific with the first name when space permits.
- Show one teacher without a separator. Omit the line when no speaker is listed. Keep the entire row a single link, with names in their original reading order and each name isolated for bidirectional text.
- Use the existing Astro component and CSS. Leave speaker data, search, event pages and shared previews unchanged.

Check the five-speaker example on desktop and phone, plus a 320px screen, mixed scripts, long names, keyboard navigation and the accessible link name.
