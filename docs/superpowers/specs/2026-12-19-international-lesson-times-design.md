# International lesson times

Implement [decision 0007](../../../decisions/accepted/0007-dutch-time-for-readers.md) and the [approved interactive preview](../../../tasks/done/0013-dutch-time-mock.md).

## Publishing

The agent supplies the announced date and clock values with a named IANA `timeZone`. Default `Europe/Amsterdam` for existing and omitted zones. Reject invalid names, abbreviations and numeric offsets; allow `UTC`. Never guess an unknown zone. A lookup returns source dates, times and zone. Preserve retries, links and revision checks. Use Temporal, with no new dependency.

## Scheduling

Derive every occurrence independently in the series zone. Local exceptions, breaks, confirmation dates and edit cutoffs use that same calendar. Preserve started occurrences and do not replay missed dates. Skip future clock gaps; reject a nonexistent explicit time; choose the earlier repeated source time. An unspecified end expires at the next local day boundary. Keep untimed dates calendar dates without inventing a clock. Keep source dates for lookup, archive paths and action identity. Timed calendar actions use the actual UTC instants.

## Readers

All visitors see the Dutch date and time, including end dates, grouping, archive, calendar labels and subsequent lessons. Use the actual Dutch weekday for normal weekly lessons. Avoid a misleading fixed day when the Dutch recurrence shifts. Two lessons on the same Dutch date must remain separately selectable.

The online-only condition is `online: true`, `womenInPerson: false`, `menInPerson: false`. Show “Online” on the agenda and “Alleen online” with a globe on the detail page. Only the detail page labels clocks “(Nederlandse tijd)”. Give subsequent lessons one shared label for an entirely online-only list, otherwise label just the relevant rows. Preserve unknown, hybrid and on-site answers. Explain a clock-change shift only when the source clock stayed fixed and the offset difference changed. Check the mock's March/April Riyadh lesson, with the original artwork and typography, down to 320px.
