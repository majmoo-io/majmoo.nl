# Organisers on the homepage agenda

The conference titles alone do not identify their hosts. Let a publisher opt in per event to show the primary organiser alongside the location on the homepage, in the existing metadata line under the title.

```text
Conferentie Dag 1
Masjid Al-Mukaram - Rotterdam

Winterdawrah Dag 1
Masjid Al-Imaan - Amsterdam
```

## Approaches

- Show the organiser when there is no speaker: useful for these conferences today, but disappears if a speaker is added later.
- Show the organiser whenever it exists: consistent, but adds text to all agenda rows.
- Opt in per event: the user's choice. The primary organiser is the first linked organisation, and speakers retain their existing placement and separator.

## Behaviour

The private API uses an optional boolean `showOrganiser` on creation and in revision-checked corrections; lookups return the effective value. It defaults to `false` for new and existing records. An omitted correction preserves the setting. The flag applies to the whole listing, including a series, and affects only the homepage agenda. If an opted-in event has no organiser, its existing metadata is used. If there is no location, show the organiser alone. Use the existing location fallback, including `Online` for an explicitly online-only event, and do not repeat the name if the venue is already the organiser.

Enable the option on both conference days for each mosque. The Masjid Al-Imaan rename was applied separately through the private API.
