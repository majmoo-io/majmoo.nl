# Majmoo.nl: Calendar subscriptions

Visitors can see what they could attend while planning their week in their own calendar app. The user chose [one subscription for the entire agenda with 90 days of recurring lessons](../../../decisions/accepted/0011-calendar-subscription-window.md). The interaction and feed details below are proposed for review.

## Approaches

The reader's next four dates give little notice for a daily series. Repeating indefinitely in the calendar app can carry a series past its next confirmation. A rolling 90 days lets Majmoo.nl apply the published schedule to each date and gives visitors time to plan. All upcoming one-off events remain eligible, however far ahead.

## Subscribing

Add **Abonneren** beside search on the upcoming agenda, including when filters find no matches. Use the existing popover pattern. Keep **Zet in agenda** on event pages for saving one date.

```text
Agenda                       [Abonneren] [Zoeken]

Abonneren op Majmoo.nl
Je volgt alle lessen en lezingen, ook als je filters gebruikt.
Open in agenda-app
Kopieer agendalink
```

Open the subscription with `webcal://majmoo.nl/agenda.ics`. Also show the selectable `https://majmoo.nl/agenda.ics` address and explain how to subscribe by URL in Google Agenda and Outlook. Keep the link usable without JavaScript or clipboard access. Tell visitors their app controls refresh timing, so last-minute changes may take time to appear.

## Calendar and updates

- Serve one public, read-only iCalendar feed named **Majmoo.nl** from Astro. No account, subscriber records or personalised URLs. A successful empty agenda returns a valid empty calendar. A failed read returns an error so clients can retain their last copy.
- Use today in Amsterdam and the next 89 calendar days. Include ongoing events until they expire. For a moved lesson, use its actual Dutch date to decide inclusion. Reuse the schedule rules independently of the reader's four-date limit. Exclude expired, withdrawn, cancelled and unconfirmed dates.
- Emit one entry per occurrence, even with multiple organisers. Reuse the event UUID and original series date for stable IDs. Use the event revision for updates. Publish a complete snapshot on each refresh, omitting removed dates. Calendar apps determine when they reconcile changes.
- Keep the title, actual time, venue or online location, and canonical event link. Include available speakers, spoken languages, organiser and livestream links in the notes. Use the existing UTC and date-only export rules and never invent an end time. Mark entries as free and supply no alarms.

## Verification

Check the first and last eligible Dutch days, the next day, distant one-offs, clock changes, series pauses, moves, cancellations and identity across refreshes. Parse the feed and check empty and failed reads. Exercise keyboard, mobile, no-script and copy fallback paths, filtered pages and the existing single-date exports.
