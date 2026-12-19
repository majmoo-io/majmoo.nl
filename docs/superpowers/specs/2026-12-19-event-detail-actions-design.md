# Majmoo.nl — planning a visit from the event page

Approved 2026-12-19.

Visitors need to check the speaker, save one lesson, find the actual venue and reach the right organiser. Keep the existing Dutch reader, mint icons, ruled headings and compact mobile layout.

## Approaches

The user chose **one date per action**. Saving all the displayed dates would add a second choice and still miss later confirmations. A subscription would require calendar refresh and cancellation handling. Each button here saves one confirmed occurrence with its actual time and location, including any moves.

Use compact, keyboard-operable choices next to the relevant fact. This keeps the aligned dates readable compared with a row of permanent provider buttons, and lets people choose their preferred app rather than guessing from the device.

## Detail page

```text
Spreker ───────────────
Maryam Hassan
Tijd en locatie ───────
Zaterdag 2 januari 2027      [Zet in agenda]
10:00 – 11:30 uur
Wekelijks op zaterdag
Studiecentrum De Bron
Voorbeeldstraat 7, 3511 AB Utrecht ↗
Beschrijving ──────────
…
Deelname ──────────────
…
Volgende lessen ───────
Zaterdag 9 januari 2027      10:00 – 11:30 uur   [calendar +]
Organisatoren ─────────
Studiecentrum De Bron
Instagram ↗   YouTube ↗
```

- Keep title and type first. Omit missing speakers and descriptions. Use **Datum en tijd** when no location is given. Keep attendance, date exceptions, organiser descriptions and original flyer access.
- Underline an actionable event address. Activate it to choose Apple Maps or Google Maps, including changed addresses on later dates. Never infer a venue from organiser details. City alone stays plain text.
- **Zet in agenda** offers Google Calendar or an `.ics` file for Apple Calendar, Outlook and other apps. Give each later icon button an accessible name including the date. Use the actual Amsterdam schedule and event link, preserve overnight end dates, and use a date-only reminder if the start time is unknown. Don't use agenda expiry as a made-up end time. Offer no calendar actions on archived or unscheduled pages.
- Allow an optional list of labelled HTTPS links on each organisation via the existing private publishing API. Show only supplied links beneath that organiser, without a new profile page. Snapshot links with the other organiser details when linking to an event. Old records without links stay readable.
- Keep actions usable without JavaScript, with visible focus and comfortable touch targets. Let controls wrap below the date on phones. Verify both organiser paths, real date exceptions, missing details, keyboard operation and narrow screens.
