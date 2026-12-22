# Majmoo.nl

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro with TypeScript and shadcn/ui. The hosting provider is open.

## Users

- Visitors looking for an upcoming lesson or lecture, or details about one they found earlier.
- A publishing agent that looks up existing reference records and submits listings on the team's behalf.

## Product Purpose

Majmoo.nl is a public agenda for upcoming and past lessons and lectures. Visitors can scan the schedule and open a listing to find the practical details, read about the organiser, and see the original flyer when one is available.

## Operating Context

The publishing agent uses a private API to look up speakers and organisations, link them to an event and enter its actual location. It can publish a single event or an entire lesson series immediately. The site and the API use the same application database.

## Capabilities and Constraints

- Lessons and lectures share one public agenda and have individual event pages.
- Agents can supply one or more spoken languages per event or date. Visitors can filter by any one of them alongside city and search. The upcoming filter matches the next lesson only; archived lessons retain their own languages.
- Agents enter the original schedule and named timezone. The site shows Dutch dates and times to everyone; each recurrence follows the organiser's local clock.
- Visitors can open the event address in Apple Maps or Google Maps and save one displayed lesson to Google Agenda or an iCalendar file. Each organiser can supply its own labelled social links.
- Detail pages show whether women and men can attend in person and whether online attendance is possible. Each answer can be unknown. A later lesson lists any differences from the next one.
- Visitors can open one or more announced livestreams or channels directly from Online te volgen. Publishing agents can correct a lesson's links at any time, including on an individual archived date, without changing its attendance answers or other dates.
- Speakers and organisations are internal collections. Organisation addresses are optional and independent of the event location.
- Each organiser can share its own link to the same event. The first organiser supplies the agenda link and canonical URL.
- A series appears once in the upcoming agenda. Its page shows the next lesson and up to three later confirmed dates. Past lessons keep their own dated pages.
- Explicit cancellations stay visible as **Geannuleerd** until the original slot expires. Series links identify the affected date and show later confirmed lessons. A whole-series cancellation leaves one notice for the next confirmed slot. A silent withdrawal hides the listing immediately, including any previous notice. Cancelled dates have no archive or calendar entry.
- Publishers can change an individual lesson, schedule a break, set a duration, stop a series or require periodic confirmation. Overdue checks pause new lessons automatically.
- Keep original organiser flyers available as provided. Majmoo.nl's own graphics are distinct from those flyers.

## Brand Commitments

Write the name **Majmoo.nl**, including `.nl`, in the wordmark, page titles, accessible names and branded graphics. Use `majmoo.nl` for the domain.

Use [Resonance Split](decisions/accepted/0003-resonance-split.md) across the public agenda, shadcn/ui components and Majmoo.nl's own graphics. The [visual archive](docs/design/resonance-split/README.md) includes the approved layout, artwork and the Social reference for future event link previews.
