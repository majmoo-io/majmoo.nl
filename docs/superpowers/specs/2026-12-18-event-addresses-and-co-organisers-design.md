# Majmoo.nl — event addresses and co-organisers

Approved 2026-12-18 · [Agreed choices](../../../decisions/accepted/0005-event-addresses-and-co-organisers.md)

## What visitors and publishers need

An organisation may have no address, and its own address may be the wrong place to send visitors. Let the publishing agent enter the actual location on the event. Most events have one organiser. When organisations collaborate, publish once, list the event once and give each organisation a shareable URL.

For **Kennis doorgeven**, the agent lists Moskee De Horizon first and Stichting Wijsheid second:

| URL | Result |
| --- | --- |
| `/moskee-de-horizon/kennis-doorgeven` | Event, linked from the agenda and used as canonical |
| `/stichting-wijsheid/kennis-doorgeven` | Same event, stays at this URL, points to the first URL as canonical |

Both pages show the same Dutch details in the existing layout:

```text
Locatie
Congrescentrum Rotterdam
Voorbeeldstraat 12, 3011 AB Rotterdam

Organisatoren
Moskee De Horizon
Stichting Wijsheid
```

Keep the existing map pin, show each available organiser description with its own name, and use `Organisator` for one. Omit missing details and empty sections. Primary affects ordering and links, not visual prominence. Keep all speakers and the original flyer. City filtering and the agenda row use the event’s location. No organisation profiles, new directory, venue collection or separate event copies.

## Approaches

The user chose **one event, one link per organiser, first organiser primary**. A neutral `/agenda` canonical for collaborations would add another link. Redirecting every co-organiser to the first would lose their own URL in the address bar. Separate event records could drift apart after a correction. For locations, an optional name and address on the event avoid requiring a reusable venue or assuming the organiser hosts the event at its own address.

## Publishing contract

Keep the existing Astro, PostgreSQL, Drizzle and authenticated publishing workflow.

- Replace private `places` with `/api/private/organisations` for creation, name/alias search and partial edits by ID. Keep stable IDs, name, aliases and optional description. **An organisation can have a full address, a partial address or no address.** Its `address` (including house number), `postalCode` and `city` can each be omitted, supplied or cleared independently. Assign a permanent unique organisation slug on creation. Apply the existing accent, Unicode and reserved-prefix rules, use `organisatie` for an empty result and disambiguate equal slugs with `-2`, `-3`, etc. A rename keeps the slug.
- On the event, `locationName`, `address`, `postalCode` and `city` are independent optional text fields. Omit unknowns. A correction can clear any one with `null`. Reject blank or NUL-containing values. An agent may copy a confirmed address from an organisation when publishing. Never fill gaps automatically or change an event when an organisation moves.
- Use ordered `organiserIds` like `speakerIds`: omitted on create means `[]`; omitted on correction preserves links and snapshots. An explicit array replaces the list and refreshes the names and descriptions from those organisations; `[]` clears it. Reject null, duplicate or unknown IDs with a field-specific 422. Position zero is primary. To change primary, send the same IDs in a different order with the current revision.
- The private API and publishing instructions switch together: retire `/places`, `venueId` and singular `organiserId`. Reject obsolete event fields rather than silently dropping them. Update the agent example and preview fixtures. Speakers and authentication keep their current contracts.
- Keep `url` as the absolute primary link in all receipts, including correction, retry, flyer and withdrawal. Add `urls` with every current absolute share link, primary first, or just the fallback. Authenticated event lookup also returns ordered `organiserIds` and current event location fields with the same revision. Keep `slug` as the UUID for existing bookmarks and flyer access. No internal IDs in the public organiser text.

## Path and edit rules

1. Assign one event slug that works under **all** listed organisation slugs, or under `agenda` alone if none are known. Check full paths, not global title uniqueness. Try the title, then `title-YYYY-MM-DD`, then `title-YYYY-MM-DD-2`, etc. A conflict at any one prefix advances the candidate for everyone. Protect the legacy `/agenda/<uuid>` namespace. Reserve the complete set atomically, including for overlapping concurrent publications.
2. Active paths serve the same event directly (200). The agenda, both pages’ canonical tags, the legacy UUID redirect and the receipt `url` all use the primary path. Never join co-organisers into duplicate agenda rows. Keep `/`, `/afgelopen`, their filters and expiry behaviour.
3. Ordinary title, date, location, flyer and reference edits leave links alone. Reordering the same organisers changes which existing link is primary. When adding or removing organisers, try the current event slug verbatim first. Only if it cannot be used across the new set, choose one dated alternative using the event title and date **after** the edit, then add a number if needed. This applies to migrated and new events equally: never guess whether a date or number in a stored slug was part of the original title. Never hand a previously issued path to another event.
4. When a path stops being current, keep it as a bookmark to the same event. Redirect directly to the **current** primary with a non-cached 302, since an organiser could return. This also covers adding the first organiser or removing the last (`/agenda` fallback). A path already owned by this event can be reactivated. Existing UUID bookmarks keep their one-hop 301. Withdrawing the event makes every path, redirect and flyer return 404 and keeps paths reserved.

## Migration and consistency

- Preserve event keys, UUIDs, revisions, states, dates, speaker links, flyer versions and every published or withdrawn path. Copy the saved venue name and effective event address and city, including individual overrides, before removing venue links. Leave new postal codes empty rather than guessing from free text. Do not copy a current reference address over a historical event.
- Create an organisation for each place marked `organiser` **or** referenced by an event’s `organiser_id`, including withdrawn events and records whose organiser flag was cleared. Preserve its ID. Copy the event’s saved organiser snapshot into position zero. If both the flag and all links are gone, the database cannot distinguish a former organiser from a venue. Keep these records in the old places archive outside the active catalog, without inferring roles from a name or URL. Give distinct organisations distinct slugs, resolving equal names deterministically without merging IDs.
- Honour the exact stored path on migrated events, even if an earlier rename, removal or duplicate name means it differs from today's default. Keep it as the primary link until an explicit membership change. Reserve old paths before allocating new ones.
- Use one ordered event–organisation relationship with saved display details and a unique registry of current and historical paths owned by event key. Keep each event, its links and its revision consistent in one transaction. Retry only actual allocation races, never publish a partial set. Same-key retries return the existing receipt. Concurrent changes to the same revision permit a single winner.
- The builder chooses table and helper names, indexing, the database locking or retry strategy, and component extraction. Preserve the existing responsive design, Dutch copy conventions, search, scheduling, direct publishing and versioned private flyer storage.

## Acceptance checks

- Migrate both an empty database and representative existing records: venue only, dual role, a cleared organiser flag with and without a surviving event link, partial overrides, renamed and same-name organisations, mismatched historical paths, withdrawals and flyers.
- Publish with zero, one and several organisers. Check both share links, one agenda row, primary canonical and receipt, explicit location, missing fields, mobile readability and isolation from later reference edits.
- Exercise a collision under only the second organisation, a migrated slug ending in a date, overlapping concurrent sets in opposite order, retries, stale revisions, invalid IDs, changing the primary, adding/removing organisers, old bookmarks and withdrawal. Verify one common slug, no leaked claims and no reassigned links.
- Run the existing unit, Astro, build and browser checks against development and built servers. Update the publishing guide and product context alongside the API.
