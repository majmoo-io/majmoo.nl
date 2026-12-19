# Majmoo.nl: Livestream links

Visitors should be able to open the expected stream or channel for a hybrid or online-only lesson in one tap. The organiser may share a destination before the actual broadcast URL exists. Never imply that a broadcast is live now or a recording is available.

## Approaches

The owner chose one or more destinations and **A · Directe links** in the clickable reader preview. A shows every supplied platform immediately. **B · Keuzemenu** saved space for many destinations but required an extra tap to discover the options. Both opened a single link directly.

## Reader

- Keep all three attendance answers. Under **Deelname**, show **Online te volgen: Ja** with named, underlined links such as **YouTube ↗**, **Telegram ↗** and **Mixlr ↗** in the supplied order. Reuse the mint colour and Lucide outgoing arrow. Place links alongside the answer where space permits, otherwise on a wrapping line below. Preserve aligned answers, visible focus, 44px targets and normal link behaviour without JavaScript.
- When no link is supplied, keep the existing answer alone. Show links only for **Ja**. A channel counts when it is the stated destination for this lesson. Never infer streams from organiser socials. Keep links on archived details with the same neutral labels.
- Under **Volgende lessen**, show differences in the online answer or links, including a different URL under the same name. When a later online date lacks the main lesson's links, show **Ja** and **Link nog niet bekend**. No stream controls on a series status page. Keep agenda rows, event URLs and calendar exports as they are.

## Publishing and corrections

- Add optional `livestreams` to the private event API, storage and reader. Use an ordered list of `{label, url}` for any platform. Reuse the existing HTTPS validation, require trimmed nonblank labels, reject credentials, duplicate normalized URLs and invalid entries with 422. Missing or empty means no links on creation or legacy records. A correction replaces the whole list, `[]` clears it and omission preserves it. A nonempty list requires `online: true`. Clear the list when online attendance is turned off or made unknown.
- A series supplies defaults for future lessons. Date exceptions can replace the list, clear it with `[]` or inherit it by omission. Offline or unknown dates suppress inherited links. A series edit preserves started dates, including their links. The agent can look up the defaults, exceptions and the actual lesson's links by date.
- **No time lock on links.** The owner wants additions, replacements and removals even during a lesson or after it ends. Allow a targeted link-only correction to a published occurrence by its actual source date, including moves and dates from paused, ended or stopped series. Update just that lesson, preserving everything else, including future defaults. Do not invent a cancelled, missed or nonexistent lesson. Existing attendance and language protections still apply. Keep revision checks, retry-safe creation and withdrawal rules.

Verify existing and new rows, invalid combinations, live and archived corrections, moved dates, series inheritance, unchanged history, keyboard and no-script access, and phone through desktop layouts. Use the existing Astro, TypeScript, PostgreSQL and Drizzle stack.
