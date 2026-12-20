# Majmoo.nl: Calendar subscriptions

Visitors can see what they could attend while planning their week in their own calendar app. The user chose [one subscription for the entire agenda with 90 days of recurring lessons](../../../decisions/accepted/0011-calendar-subscription-window.md) and approved the compact menu with a read-only link field and copy icon.

## Approaches

The reader's next four dates give little notice for a daily series. Repeating indefinitely in the calendar app can carry a series past its next confirmation. A rolling 90 days lets Majmoo.nl apply the published schedule to each date and gives visitors time to plan. All upcoming one-off events remain eligible, however far ahead.

The user chose the compact menu over the inline guide. The menu keeps the listings in place. The inline guide gives instructions more space but pushes the agenda down. The user suggested combining the address and copy action in a single field.

## Subscribing

Keep **Abonneren** beside search on the upcoming agenda, including when filters find no matches. Use a quiet text button with a 44px touch target. At 320px the current heading leaves 119px before search. Omit a decorative icon and allow the actions to wrap when text is enlarged. Keep **Zet in agenda** on event pages for saving one date.

Use the existing popover pattern. Let visitors choose the app they recognise. A generic **Open in agenda-app** leaves Google Agenda users on a phone without a working setup path. Show setup instructions in place of the app list, with a back button that returns focus to the selected app.

```text
Agenda                       [Abonneren] [Zoeken]

Agenda volgen
Bekijk alle lessen en lezingen van Majmoo.nl in je eigen agenda.

Apple Agenda                   ↗
Google Agenda                  ›
Outlook                        ›
Andere agenda                  ›
```

When any filter is active, add **Je filters gelden alleen op deze website.** before the choices. Keep all choices available on every device. Opening the panel or choosing an app must preserve the visitor's search, filters and position in the agenda.

- **[Apple Agenda](https://support.apple.com/nl-nl/guide/iphone/iph3d1110d4/ios)** opens `webcal://majmoo.nl/agenda.ics` for confirmation in the calendar app. Keep the manual link available under **Andere agenda** if the device has no handler.
- **[Google Agenda](https://support.google.com/calendar/answer/37100?hl=nl)** explains the computer requirement first: **Open majmoo.nl op je computer en kies Abonneren. Kopieer de agendalink. Kies in Google Agenda ‘Andere agenda’s’ → ‘+’ → ‘Via URL’. Plak de link en kies ‘Agenda toevoegen’.** Explain that the calendar then appears in the mobile app using the same account.
- **[Outlook](https://support.microsoft.com/nl-nl/outlook/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web)** shows **Kopieer de agendalink. Open Outlook in je browser. Kies ‘Agenda toevoegen’ → ‘Abonneren via web’. Plak de link en bevestig.** File uploads give a one-time copy.
- **Andere agenda** explains how to subscribe by URL.

Each setup guide ends with one read-only field labelled **Agendalink** containing `https://majmoo.nl/agenda.ics`. Tapping the address selects the whole URL. Put an icon-only button at the right inside the same border, with a 44px target and accessible name **Kopieer agendalink**. After a successful copy, briefly swap the icon for a checkmark and announce **Link gekopieerd** to screen readers. If copying fails, select the URL and show **Kopieer de geselecteerde link zelf.** Without JavaScript, keep the field and instructions available and hide the copy button. Only the calendar app can confirm a subscription.

Keep the open panel within the viewport, with visible keyboard focus and a way to close it and return focus to **Abonneren**. Include a short timing note: **Je agenda werkt zichzelf bij. Kijk voor de laatste wijzigingen op Majmoo.nl.** Outlook notes that refreshes can take over 24 hours.

## Calendar and updates

- Serve one public, read-only iCalendar feed named **Majmoo.nl** from Astro. No account, subscriber records or personalised URLs. A successful empty agenda returns a valid empty calendar. A failed read returns an error so clients can retain their last copy.
- Use today in Amsterdam and the next 89 calendar days. Include ongoing events until they expire. For a moved lesson, use its actual Dutch date to decide inclusion. Reuse the schedule rules independently of the reader's four-date limit. Exclude expired, withdrawn, cancelled and unconfirmed dates.
- Emit one entry per occurrence, even with multiple organisers. Reuse the event UUID and original series date for stable IDs. Use the event revision for updates. Publish a complete snapshot on each refresh, omitting removed dates. Calendar apps determine when they reconcile changes.
- Keep the title, actual time, venue or online location, and canonical event link. Include available speakers, spoken languages, organiser and livestream links in the notes. Use the existing UTC and date-only export rules and never invent an end time. Mark entries as free and supply no alarms.

## Verification

Check the first and last eligible Dutch days, the next day, distant one-offs, clock changes, series pauses, moves, cancellations and identity across refreshes. Parse the feed and check empty and failed reads. Exercise keyboard, mobile, no-script and copy fallback paths, filtered pages and the existing single-date exports. Check expanded instructions at 320px and with enlarged text. Verify a real subscription and a rescheduled date in each supported app where available, recording any untested clients separately.
