# 0019: Keep agenda addresses URL-safe

Created by: Sonnet 5.5
Date: 2026-12-28
Context: [Task 0081](../../tasks/in-progress/0082-url-safe-agenda-links.md), `event_path_segment` in `drizzle/0016_url_safe_paths.sql`
Extends: [0004](0004-readable-agenda-links.md)

## Context

[Decision 0004](0004-readable-agenda-links.md) made addresses readable and permanent. The function behind them (`event_path_segment`) folded Latin accents but kept every other letter, so Arabic and characters such as `ı` and `ʿ` reached public addresses. WhatsApp handles such raw non-ASCII links badly: the link preview for `/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib` kept losing its image. The old function also depended on the database locale through `[:alnum:]`.

## Decision

Every public address uses only `a-z`, `0-9` and hyphens. This replaces the earlier handling of letters in address segments (keeping non-Latin letters, from migration `0003`); the rest of 0004 stays in force and 0004 stays accepted. `event_path_segment` folds accents as before, folds letters that do not decompose (`ı`, `ß`, `ø`, `ł`, `đ`, `æ`, `œ`), turns every other run of characters into one hyphen and drops non-Latin letters. It no longer depends on the database locale. An empty result falls back to `activiteit` or `organisatie`. Event and organiser addresses use the same function.

Migration `0016_url_safe_paths.sql` moves only addresses that are not URL-safe. The old path stays in `event_paths` without a position as history and redirects (302) to the current address, also with a date and for `/og` cover URLs. Safe addresses never change. The rest of 0004 stays in force: the permanence of addresses, the `/agenda/<event-slug>` fallback, and the UUID links.

On 2026-12-28 the publicly visible events in the live agenda and archive numbered 21, of which 3 had a non-safe address: two under the organiser `Dr. Mesut Süzen Hocamızın Dersleri` and the event with `ʿ` in its title (jamaʿah). Those three are the expected visible effect in production, but the migration moves every unsafe active row, including withdrawn or hidden events that the public pages do not show. The old-to-new mapping must therefore be read from production `event_paths` and `organisations` before and after the migration, and the run must report it.

## Alternatives considered

- **Percent-encode only:** The link stays valid but still carries the characters that break the preview, and it is unreadable in a chat message.
- **Transliterate Arabic:** There is no single correct romanisation, and a wrong or inconsistent one in a permanent address cannot be corrected later.
- **Leave old links alone:** The links that are already shared keep losing their preview, which is the problem to solve.
- **301 for retired addresses:** A retired path can become active again when its organiser returns, so a cached permanent redirect could point the wrong way. The redirect stays a non-cached 302.

## Consequences

- Previously shared links keep working and land on the clean address. Their `/og` cover URLs also redirect.
- A title in Arabic only gets the fallback `activiteit` (with the date or a number when repeated). A publisher who wants a readable address gives the first title in Latin letters and sets the full title by correction, because addresses are permanent after creation.
- The migration is not rerun where it was already applied, so changes to the file after deployment need a new migration.
- Withdrawn paths stay reserved, so a clean address never collides with a retired one.
