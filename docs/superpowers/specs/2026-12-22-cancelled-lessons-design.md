# Cancelled lessons and lectures on Majmoo.nl

Someone checking an announcement before leaving home should find it where they saw it, understand which date is cancelled and see when they can attend next. The owner approved the agenda and detail mockups in [decision 0017](../../../decisions/accepted/0017-show-cancelled-lessons-in-place.md). The behaviour under **Proposed rules** is for review.

## Approaches

- **A: filled label, muted time.** Easy to find by title, less obvious when scanning the time column.
- **B: crossed-out time, icon and text.** Makes the change visible in both columns, with a less distinct label.
- **Chosen combination:** keep B's dimming and crossed-out time, use A's compact label shape with a thin outline, and write `Geannuleerd`. Keep the row clickable in both layouts.

## Approved presentation

Fictional example with the time crossed out and the label outlined:

```text
Woensdag 23 december
19:00   Arabisch leren  [Geannuleerd]
Les     Ustadh Yusuf Idrissi
        Utrecht
        Nederlands   Wekelijks op woensdag
        Volgende les: 30 december
```

Keep Majmoo.nl's typography, date headings, columns, arrow and focus treatment. Dim the title (`#C1C6BF`) and supporting text (`#90968E`) individually. Strike through the muted time. Use `#E8A6A1` label text, a 1px `#BA817D` border, 5px corners, transparent fill and no icon. Put the label directly after the title in reading order. Wrap it intact when space runs out. Keep the next date at normal contrast, with the mint calendar icon and day and month together.

On the detail page, show the label below the title with `De les van woensdag 23 december gaat niet door.` Use `De lezing` for a lecture. Keep the speaker, city or online format and language recognisable. Under `Oorspronkelijke datum en tijd`, show the full Dutch date and strike through the supplied clock times only. Show `Volgende lessen` with calendar actions for the confirmed dates. Omit empty sections.

## Approved removal of a mistaken notice

The owner chose to [allow immediate removal](../../../decisions/accepted/0018-allow-removing-cancellation-notices.md) after cancelling a one-off event or a whole series. A second private `DELETE` with the current revision and no cancellation flag clears `cancelled`, leaves the listing withdrawn and advances the revision once. All public links and previews become unavailable immediately. Keep the existing lock and conflict checks. Stale requests, repeated withdrawals after removal, repeat cancellations and edits to withdrawn listings still return 409.

The normal silent withdrawal flow retires any pending Telegram draft. A message already posted to WhatsApp needs manual correction. For a single date in a published series, the existing exception reset can restore the lesson.

## Proposed rules

### When a notice appears

Use the existing explicit cancellation signals. Keep a notice in the agenda until the advertised activity would normally expire: at its end, including any overnight end, or at the next midnight in the source timezone when there is no end time. Use the existing Dutch display, ordering, seasonal labels and date-only rules. Never invent a clock. Cancelled dates stay out of `/afgelopen` and have no dated archive pages.

| Publishing action | Agenda and shared page |
| --- | --- |
| Cancel a one-off event (`DELETE` with `cancelled: true`) | Keep its row and show the notice on its existing links until normal expiry. Then remove the row and return 404 on those links. |
| Cancel a date in a published series | Keep one row per series. When the cancelled slot is the earliest unexpired one, show it with the first later confirmed date. At expiry advance to the next slot, including another cancellation if applicable. The stable series link follows the same selection. |
| Cancel a whole series (`DELETE` with `cancelled: true`) | Show one notice at the first unexpired confirmed lesson as of the withdrawal, saying `De resterende lessen gaan niet door.` Never advance this notice to another week. Hide all other dates and archive links for this withdrawal. Return 404 after that slot expires or if there was no eligible slot. |
| Withdraw without the flag | Immediately hide every row, link, flyer and preview, including any earlier cancellation notices. |
| Move, break, stop, end or pause a series | Keep existing scheduling and confirmation rules. These actions alone never produce a cancellation label. |

For a published series, select the displayed slot before applying search, city and language filters. Use that slot's details for the filters and their options. Keep later weeks from displacing it. Exclude dates outside the course, in breaks, missed during a pause, beyond the confirmation deadline or with a nonexistent local clock time. Respect the existing rules for ongoing lessons.

**Same-day replacements.** For a given series and actual date in the organiser's timezone, show a confirmed replacement once. If it moves away, the original cancellation is visible again until its own expiry. If the replacement itself is cancelled, use its last advertised details and expiry for that day. Resolve the day before checking expiry so an older notice cannot reappear when the replacement ends. A stale calendar link for the cancelled original must still fail. Distinct source dates that happen to fall on the same Dutch day keep their identities.

### Which dates and actions to show

- Keep up to three later **confirmed** lessons in chronological order. Skip cancelled slots when finding `Volgende les`, even across consecutive cancellations. Omit the hint when no later date is confirmed. After the last notice expires, use the existing ended, paused or unscheduled state.
- If an earlier lesson is still going ahead, keep its row and main details unchanged. Show cancellations among the next three scheduled slots as separate dated notices above `Volgende lessen`, without consuming a confirmed date or implying that the whole series is cancelled. Apply the same rule to further cancellations when the first slot is cancelled. Keep the notice visible even if there are no later confirmed dates.
- For the cancelled slot, omit attendance, livestreams, maps, the original flyer, promotional description and calendar actions. For later confirmed dates preserve calendar actions and practical details. When the main slot is cancelled, use the first confirmed date as the reference for location, language, attendance and streams: show its full details there and show subsequent differences against it. Keep these details clearly tied to their own dates.
- An allowed reset or replacement of a cancellation removes its notice immediately. Keep earlier real lessons in the published series archive. A series-wide flyer remains available on ordinary published dates. A withdrawn listing's flyer stays inaccessible, including direct requests.

### Links, calendars and publishing

Keep [organiser aliases and the primary canonical URL](../../../decisions/accepted/0005-event-addresses-and-co-organisers.md), historical redirects and legacy UUID redirects for visible pages. For a cancelled main slot, include `Geannuleerd` and the affected date or series scope in the page title, shared title, description, image and alt text. Use the existing artwork and versioned URLs. Do not present the original clock or venue as an invitation. Reject stale image versions. External apps may retain old previews.

Use the public display rules only for the reader. Keep the [subscription](../../../decisions/accepted/0011-calendar-subscription-window.md), private schedule lookups, draft generation and eligibility for individual calendar downloads based on confirmed lessons. Reject direct iCalendar and Google Agenda requests for a cancelled identity. Keep existing UIDs and checks on the actual date and original identity. Existing manually saved copies cannot be recalled.

Keep the existing Astro, TypeScript and PostgreSQL stack and publishing request formats. A cancelled exception currently replaces any previous move or override. For new cancellations, preserve the effective date, time, expiry and identifying agenda facts from just before the change, keyed by the original lesson date. Keep the saved facts separate from attendance history. Discard them when that identity is reset or changed back to a real lesson. For cancellations supplied at creation or older exceptions without saved facts, use the valid regular slot; earlier overrides cannot be recovered. Do not read private Telegram state to reconstruct them.

Leave storage details, helper boundaries and query strategy to the builder. Keep recurrence expansion bounded. Update the publishing instructions to explain which removals remain public and for how long. No new editor controls, automatic messages, changes to manual WhatsApp posting or production data edits.

## Checks

Use fictional listings and controlled dates. Verify links and filters before and at expiry, consecutive and final cancellations, a moved date with changed time and city, a same-day replacement later moved or cancelled, reset, breaks, confirmation limits, clock changes, untimed and overnight lessons. Check plain withdrawals, whole-series cancellation, notice removal with stale and current revisions, competing requests, draft retirement, archive pages, previews and flyer access. Test both calendar actions, stale URLs and the subscription against unaffected dates. Check keyboard navigation, accessible link names, long Dutch and Arabic titles, contrast and wrapping from 320px through desktop.
