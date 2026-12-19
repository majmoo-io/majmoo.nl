# Majmoo.nl: Voertaal

Visitors need to find lessons and lectures they can follow. A class about Arabic taught in Dutch should match **Nederlands**, regardless of its title. Publishers supply the languages actually spoken, in order. Never infer them from the subject, speaker, venue or flyer text.

## Approaches

The user chose **show and filter**, then **A · Eigen regel** in the interactive preview. A gives languages a consistent line below the speaker and place, with room for multiple languages. B placed them inline to save space but wrapped less predictably on phones. A detail-only field would require opening every candidate.

## Agenda and reader

- Show full Dutch names beside Lucide’s Languages icon, e.g. **Nederlands en Arabisch**. Give the line an accessible label. Keep recurrence beside it when space permits, otherwise below. Keep the whole row clickable.
- Place **Voertaal** or **Voertalen** beside **Spreker** on wide readers and below it on phones. With no speaker, show only the language section before the schedule. With unknown languages, omit the agenda line and show **Voertaal: Onbekend** on the reader. A series status page without a scheduled lesson has no language section.
- Add **Alle talen** beside **Alle steden**. On narrow screens the two filters sit below the period links. A visitor can select one language. Either language matches a bilingual event. Combine it with city and search, preserve `taal` across periods and clear it with **Wis filters**. Offer the available languages by Dutch name, keep a selected filter visible even with no matches and support the existing GET form without JavaScript.
- Apply the filter to the next actual lesson, never promote a later date. Filter archived dates individually. Under **Volgende lessen**, show only differences from the displayed lesson, including an explicit return to unknown.

## Publishing and history

Add nullable `spokenLanguages` to events, private publishing, lookup and corrections. Store an ordered array of unique canonical language codes such as `["nl","ar"]`. Use the server's Dutch `Intl.DisplayNames` and `Intl.ListFormat` for consistent names and lists. Accept recognized two- and three-letter language codes, normalize aliases and case, and reject empty lists, duplicates, unknown codes and non-language placeholders with 422. No new collection or dependency.

Omission on creation or an old snapshot means unknown. Omission on correction keeps the current value. Explicit `null` clears it. A series default applies unless an exception replaces it for that date, including `null`. Follow attendance rules for started lessons, historical snapshots and revision checks. Do not change event links, calendar exports or free-text search.

Verify migration on existing rows, publishing and corrections, history, mixed language series, combined filters, keyboard and no-script access, and layouts from 320px to desktop.
