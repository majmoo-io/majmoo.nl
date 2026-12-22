# WhatsApp channel drafts in Telegram

The editor should receive Dutch copy as part of publishing a lesson on Majmoo.nl. They paste the text into the WhatsApp channel and decide when to post it. The message should make sense even when a link preview is missing or cached.

## Approaches

- **Telegram drafts with confirmation (chosen).** One tap after posting tells Majmoo which details readers received. This lets several edits become one announcement. See [decision 0015](../../../decisions/accepted/0015-confirm-whatsapp-sharing-in-telegram.md).
- **Send on every relevant edit.** This removes the confirmation step but can send a correction before the first announcement has gone out.
- **Private copy page.** The editor could retrieve drafts on demand. They would have to check the page for changes. The owner chose delivery in Telegram.

The owner chose manual posting, the three actions below and the change categories. The examples, handling of skipped drafts, launch behaviour and technical choices below are proposed defaults.

## What the editor receives

Send one plain text message in a private conversation with a dedicated Telegram bot. Preserve the literal asterisks for WhatsApp bold. The editor can copy the entire message using Telegram's normal copy action. Keep buttons outside the text. Telegram's [copy button](https://core.telegram.org/bots/api#copytextbutton) holds only 256 characters.

Example with the mosque's prayer time and the translator supplied separately:

```text
🟢 *Nieuwe lezing*

*Etiquette van een moslim*

Woensdag 30 december 2026
Moskee Al-Ihsane, Amsterdam

Maghrib is om 16:35 uur. De lezing begint na het gebed.
Arabisch met Nederlandse vertaling door Ustadh Ayub As Somali.

Broeders en zusters zijn welkom. Ook online te volgen.

https://majmoo.nl/moskee-al-ihsane/etiquette-van-een-moslim
```

**✅ Gedeeld** · **⏭️ Overslaan** · **🔗 Bekijken**

Example after a time change to a previously announced lesson (fictional):

```text
🟠 *Wijziging*

*Arabisch voor beginners*

De les van woensdag 13 januari begint om 20:00 uur in plaats van 19:30 uur.

Utrecht
https://majmoo.nl/agenda/arabisch-voor-beginners
```

Example for a confirmed cancellation of one date in that series:

```text
🔴 *Geannuleerd*

*Arabisch voor beginners*

De les van woensdag 13 januari in Utrecht gaat niet door.

https://majmoo.nl/agenda/arabisch-voor-beginners
```

Use 🟢 *Nieuwe les*, 🟢 *Nieuwe lezing* or 🔵 *Nieuwe lessenreeks* for a first announcement. Show the title, confirmed speakers, Dutch date and time, venue and city, language, attendance and one canonical Majmoo link. For a series, state the cadence and the next confirmed date. Keep the existing Open Graph preview. WhatsApp decides whether to fetch it. Omit greetings, promotional lines, unknown details and empty sections. Use the speaker names saved with the event. Use “Sheikh” and “Ustadh” in editorial text.

Reuse the agenda's Dutch times, seasonal labels, language names and online-only rule. Keep an untimed date untimed. Include only confirmed participation options; explain when a previously confirmed option becomes unknown. Never infer translation, speaker roles, admission restrictions or an exact lecture start from a language pair, description or flyer.

Collect two optional facts in the private publishing workflow:

- `afterPrayer` names the prayer that precedes the talk. When present, a supplied `startTime` is the prayer time used for the agenda reminder. If the time is unknown, just say “na het maghribgebed” for Maghrib. When an exact lecture time is confirmed, clear `afterPrayer` and use `startTime` for the lecture. Put any additional prayer clock in the description. The draft uses one clock. Check the meaning of older reminder times before opting a listing in.
- `translationCredit` is a short verified language and translation line, as in the example. It replaces the generic language line in the draft. With no credit, list the supplied spoken languages. A translator is only a speaker if explicitly listed as one.

Both fields can be set on individual events, series defaults and date exceptions. Omission on a new exception inherits the series default; explicit `null` clears it. Follow the existing rules for replacing or resetting exceptions and preserving past lessons. Check the credit when changing languages and the prayer when changing the time, including on an exception. These fields affect drafts only.

## What deserves an update

| Change after sharing | Draft |
| --- | --- |
| Date, time, prayer timing, venue, address or city | 🟠 Wijziging, give the old and new details where known |
| Speaker added, replaced or removed | 🟠 Wijziging, name the confirmed speaker or say the speaker is no longer confirmed |
| Spoken language, translation credit, in-person attendance or online availability | 🟠 Wijziging, state the affected detail |
| Livestream added, removed or its destination changed | 🟠 Wijziging, direct readers to the current listing |
| Confirmed cancellation of an announced event or date | 🔴 Geannuleerd, identify exactly what is cancelled |
| Typo, wording, description, flyer, reference-only maintenance or equivalent values | No new message |

Use templates over structured values. Ignore formatting and order differences where the facts are identical. A spelling fix in a speaker's saved name with the same speaker ID is editorial. A changed address can affect travel, so surface it for review even if the change is small. A title correction alone refreshes an open draft. Avoid interpreting prose edits. No scheduled reminders, automatic WhatsApp posts, other social networks, new public pages or changes to preview artwork in this release.

## The three actions

**Gedeeld** confirms the exact draft version. **Overslaan** dismisses this version and leaves the shared facts intact. **Bekijken** opens the current canonical listing without changing anything. After either decision, retire the action buttons and show the result in Telegram. Never change a previously confirmed message into a later update.

Confirming the first announcement records the practical details of the linked listing at that version, including the address, stream destinations, series rule and existing exceptions, even if the short text mentions only the next date. This is the reference for later comparisons. It makes a change to a later date or a stream destination eligible for a draft. An update covers the changes it describes, including the full set behind a condensed summary. A skipped change stays excluded. Bind the button to those details as well as the visible text so an unseen change to the same link cannot be confirmed accidentally.

- Before the first share, edit one pending announcement in place. If skipped, wait for a new meaningful change before offering a fresh announcement. Never call it a correction until a post has been confirmed.
- After a share, create one pending update per listing. Combine outstanding changes. If 19:30 becomes 20:00 and then 20:15, show 19:30 to 20:15. Returning to 19:30 before confirmation retires the obsolete draft.
- Remember skipped values by field and, for series, by affected date. A skipped speaker change stays out of an unrelated time update. If that field changes again, compare it with the last shared value. Confirming a time-only update advances only the announced facts. Clear a suppression when its value is changed or reverted.
- A callback applies once to the version shown. A stale tap cannot mark a newer version as shared. Tell the editor when a draft has changed and to review the latest version. If they already posted an older copy or edited it in WhatsApp, they must reconcile the channel manually. The bot cannot observe WhatsApp.

## Lessons, series and cancellations

Use the stable event key across organiser aliases and URL changes. Announce a series once. Compare its shared schedule and explicit exceptions by original lesson date, applying the same recurrence and timezone rules as the agenda. A moved lesson keeps its identity. Name the affected date in an update, including changes beyond the four dates currently on the detail page. Group multiple changes into one draft per series. State a changed break, end date or explicit stop once. A change to one date must never imply that the entire series has stopped.

Natural date progression, expiry, an overdue confirmation or a routine reconfirmation alone create no update. Refresh the next date on an outstanding first announcement. Retire ordinary drafts when there is no relevant upcoming or ongoing lesson. Ignore archived corrections. A reset of a previously announced cancellation says that the lesson is going ahead after all.

The current publishing API can cancel an occurrence explicitly. A withdrawal also removes a duplicate or erroneous listing and makes its URL return 404. Add an optional explicit cancellation flag to the revision-checked withdrawal. Only an explicit cancellation of something already announced generates a red draft. Use its last shared identifying details. Omit the URL and **Bekijken** when the listing has gone. A plain withdrawal or cancellation of the whole event before sharing retires the pending announcement quietly. If only one date is cancelled before a series is shared, refresh the first announcement with the next remaining date.

Cancellation and early stop notices survive removal of the final date. Keep a cancellation through the end of the last announced Dutch day affected, including any overnight end. For a stop or withdrawal of an entire series, use the next previously scheduled lesson as the deadline. Compute that date from the saved schedule as of the edit, even after downtime. If there was no upcoming date for a previously announced active series, allow seven days from the edit. Retire earlier on confirmation, dismissal or reversal. An explicit stop says that future lessons have ended; an ongoing lesson finishes normally.

## Delivery and safeguards

Use the existing TypeScript application and PostgreSQL database. Run one separate worker with outbound access to the [Telegram Bot API](https://core.telegram.org/bots/api). The web process keeps its current network restrictions. Telegram latency or failure must never delay publishing. Use deterministic formatting; no external copywriting service is needed.

1. Extend the private publishing inputs and storage for the two optional facts and cancellation intent. Keep existing clients valid. Write facts with the event revision and expose them to the authenticated editor for correction. Keep bot controls, delivery state and credentials out of public pages, the feed and analytics.
2. On first activation, record the existing catalogue quietly. Keep those listings out of the workflow until an operator chooses to prepare one or mark its current facts previously shared after checking the channel. Never assume a historical post. Automatically prepare newly published, unexpired listings thereafter. On restart use persisted state, so changes during downtime are picked up.
3. Reconcile committed events about every 15 seconds. Use a consistent read of each listing, its saved speaker and organiser names, active URL and schedule. Persist the last observed version, shared facts, skipped values, pending text and version, Telegram message ID and delivery status. Rebuild from current facts before sending or accepting a decision. A flyer-only revision must leave a valid button usable. Refresh open drafts as dates pass without creating new posts.
4. Use `sendMessage` for a new draft and `editMessageText` for corrections. Keep text within Telegram's 4,096-character limit. Condense long lists and refer to the listing for full details, preserving the status, identifying date, essential change and complete link. Flag an unrepresentable message for manual review. Send plain text with no Telegram parsing. Use short opaque version tokens within the 64-byte callback limit.
5. Receive button taps via `getUpdates` long polling. Allow only the configured editor in the designated private chat. Match the message ID, action and current token. Commit the decision before advancing the update offset and answer the callback. Ignore duplicates, unrelated messages and unauthorised senders. Use a single active consumer even during rollouts.
6. Retry transient errors with bounded backoff and respect Telegram's retry interval. Recreate a definitively missing pending message once. If a new send may have succeeded but its ID was lost, flag it for operator reconciliation before resending. Surface failures in a private operational status check. Provide a documented recovery path for stale drafts, ambiguous sends and accidental confirmations.

Keep the bot off by default. Launch requires a dedicated bot token, the editor starting the bot, a verified private chat and user ID, limited database grants and restricted network access. Keep secrets in deployment secret storage. The worker needs read access to selected catalogue data and write access to its own state only. Never log the token-bearing request URL, message text, raw updates or chat identifiers. Store no WhatsApp subscriber information. Purge redundant delivery data 30 days after the event or series ends, retaining only enough information to prevent replay. Document Telegram's separate message retention and review the handling of editor and speaker details before activation.

## Acceptance and handoff

Use synthetic events and a fake Telegram server. Check Dutch copy, date-only and prayer-relative times, unknown attendance, international times, multi-organiser links, long text and series changes. Test creation followed by flyer upload and a time edit, sharing, skipping, reversals, cancellation, a restored date, ordinary withdrawal and expiry. Exercise concurrent edits, duplicate or unauthorised taps, restart, delivery failures and quiet first activation. Confirm existing publishing, agenda, calendars and previews still work with the worker disabled or offline.

Before enabling delivery, validate copy and paste on a phone in a private test conversation, using a synthetic example and the editor's permission. Do not send test posts to the public channel. Leave table layout, packaging and retry intervals to the implementer. Production activation and credentials are separate from implementation.
