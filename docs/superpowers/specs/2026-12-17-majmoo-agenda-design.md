# Majmoo.nl agenda — first release

Approved 2026-12-17 with the full brand name **Majmoo.nl**.

The [readable links decision](../../../decisions/accepted/0004-readable-agenda-links.md) updates the original public URLs below.

## What it is for

Majmoo.nl helps visitors find upcoming lessons and lectures and look up past ones. The public site is a vertical agenda built with shadcn/ui. Visitors open an event to see the practical information and the original flyer when one is available. The catalog keeps speakers, places, and organisations as reusable internal records.

The publishing agent can create and correct public listings directly. A valid submission is visible immediately; there is no approval queue. A submission that references an unknown record is rejected with a useful error rather than publishing an incorrect link.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **Application database and private API — selected** | Keeps the public site and the agent's publishing workflow in one app. Majmoo.nl owns lookup, validation, and publishing. |
| Headless CMS | Provides a ready-made editor for people and an API for the agent, but introduces a separate service and an editorial UI that this release does not need. |

The user selected the application database and private API for the agent-first workflow.

## Public site

Sketch of the homepage:

```text
Majmoo.nl                      Agenda                         Zoeken

Islamitische lessen            [Aankomend]  Afgelopen     Alle steden
en lezingen
                               Vrijdag 18 december ─────────────────
                               19:30   De rust van het gebed       ↗
[Moonlit landscape]            Lezing  Yusuf Idrissi / Rotterdam
```

| Page | URL | Navigation |
| --- | --- | --- |
| Agenda | `/` | The site name links here. Upcoming and past entries share this page. |
| Lesson or lecture | `/agenda/<slug>` | Linked from each agenda entry. The detail page links back to the agenda. |

```text
Agenda (/)
└── Lesson or lecture (/agenda/<slug>)
```

```mermaid
graph TD
    Agenda["Agenda: upcoming and past"] --> Event["Lesson or lecture detail"]
    Event --> Agenda
```

- Upcoming entries are ordered soonest first; past entries are ordered most recent first. Each listing shows the date, known time, title, known speaker, and known location.
- The detail page shows the scheduled date and time, description, speaker names, venue and address, organiser name and short description, and original flyer whenever supplied. It omits missing optional information and preserves the original uploaded flyer for viewing or download.
- Put the schedule and practical details before the flyer. The listing works as a single column on mobile and desktop. Use shadcn/ui for the public UI and keep date, address, and other essential information available as text.
- Only event pages are public. Speaker, venue, and organiser names on those pages are text, with no public profiles or directories. A removed listing leaves the agenda and no longer resolves publicly.

## Shared identity

Use **[Resonance Split](../../../decisions/accepted/0003-resonance-split.md)**. The [visual archive](../../design/resonance-split/README.md) contains the selected desktop and mobile layouts, source artwork and social reference.

Use **Majmoo.nl** in the wordmark, page titles, accessible names and branded graphics. Use `majmoo.nl` for the domain.

On wide screens the Majmoo.nl wordmark and moonlit mosque illustration stay on the left while the agenda scrolls on the right. On smaller screens the illustration becomes a shallow landscape above the agenda. The agenda itself is always a single vertical list. Switch between upcoming and past entries; search and city filtering sit with the list. Group entries by date, with time and event kind beside the title, speaker and city.

Use Manrope and the small mint rosette. Apply the same roles to shadcn/ui: dark background `#101210`, primary text `#EEF1EB`, supporting text `#A3A8A2`, dividers `#343934`, and mint `#BEF4C9` for times and the selected period.

Use the [4:5 Social card](../../design/resonance-split/social.png) as the starting point for [future event link previews](../../../tasks/in-progress/0002-event-link-previews.md). Keep organiser-supplied flyers in their original form.

## Data and publishing

The app owns three content collections:

| Collection | Fields and relationships |
| --- | --- |
| Lessons and lectures | Title, kind, event date, optional start time and end date/time, description, flyer, stable event key and slug, publication state, and revision. References zero or more speakers, an optional venue, and an optional organiser. Stores the public details shown for this occurrence. |
| Speakers | Stable ID, display name, and aliases. Includes students of knowledge. |
| Places and organisations | Stable ID, name, aliases, and venue and/or organiser roles. Places can have an address and city; organisations can have a short public description. A masjid can be both venue and organiser. |

The private API uses a server-side credential issued for the publishing agent. Its workflow is:

1. **Look up existing records.** Search by name and aliases. Results include stable IDs and useful context such as venue city and address. The agent chooses a matching ID and can explicitly add or correct a reference record when it has enough information.
2. **Submit the listing.** The agent supplies the title, event kind, and date, plus whatever optional details it knows. It provides reference IDs for the people and places it identifies. Uploading the original flyer is optional. Unknown IDs, wrong roles, or invalid event data produce actionable errors. If the agent cannot distinguish two possible matches, it can leave an optional reference out and add it later once known.
3. **Publish directly.** A successful submission returns the public URL and is immediately readable. The agent supplies a stable event key on creation. A create request for an existing key returns the existing event and its publication state without changing it, including after correction or withdrawal.
4. **Find, correct, or withdraw a listing.** The agent can search events by title and date to recover the event key and current revision in a later session. Corrections and withdrawals are explicit operations that check the current revision, so stale requests cannot undo a more recent change. A correction keeps the public URL. Restoring a withdrawn listing is outside the first release.

## Event-handling defaults

- **One scheduled occurrence per listing.** A series can be listed as separate dated entries. An event can cross midnight by specifying its end date and time.
- **Keep the details that applied to each event.** At publication, save the speaker names, venue name and address, and organiser name and description shown for that event. An event-specific address takes precedence over the linked venue's address. Editing a shared reference record does not rewrite existing listings; the agent can correct a listing directly.
- **Serve the flyer with its listing.** Each flyer has a URL tied to the event and the uploaded version. That URL stops serving the file if the listing is withdrawn or the flyer is replaced.

## Other defaults and scope

- **Public language and time:** Dutch interface copy, keeping submitted event titles and descriptions as written. Display and classify dates in `Europe/Amsterdam`. An event moves to the past at its end time, or after its local calendar date ends if no end time was supplied. Show date-only listings without an invented time.
- **Implementation:** An Astro app with TypeScript and shadcn/ui through Astro's React integration. Use Astro endpoints for the private API and render the public event pages and agenda on request so new listings appear without a rebuild. PostgreSQL with Drizzle and private S3-compatible flyer storage are the defaults. The hosting provider and production Astro adapter are open.
- **Outside this release:** A manual editing dashboard, public speaker or organisation directories, automated event discovery or flyer parsing, visitor accounts, and recurring-series management. The API is the handoff point for the agent that enters listings.

## What verifies the release

- An authorised agent can find existing reference records, publish an event, and open the returned public URL immediately.
- Repeating a create request makes only one entry and does not undo a later correction or withdrawal. The agent can recover the event key through lookup. A correction keeps the public URL, and stale changes are rejected.
- Unknown references and unauthorised writes fail without creating or changing a public event.
- The agenda shows the upcoming and past groups in order and moves events across the time boundary as specified, including date-only listings and events ending after midnight.
- A detail page shows the available practical information and original flyer. Opening a listing never requires a public speaker or place profile.
- Updating a shared venue or organiser record preserves the details on existing listings. Replacing a flyer or withdrawing its event stops the old flyer URL from serving the file.
