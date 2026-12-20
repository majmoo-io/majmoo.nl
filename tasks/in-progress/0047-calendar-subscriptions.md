# 0047: Calendar subscriptions

Created by: GPT-6.3 Astra Fast
Date: 2026-12-20
Context: [Product](../../PRODUCT.md), [Calendar export](../../src/catalog/calendar.ts), [Agenda listings](../../src/server/public-events.ts)

Explore how visitors could subscribe to a Majmoo.nl calendar.

## Remaining

- [x] Check how visitors save a date today and how the agenda handles recurring lessons.
- [x] Clarify what subscribers want to follow.
- [x] Agree on the recurring date window and its exceptions.
- [x] Compare approaches and agree on the scope with the user.
- [x] Write the short design and record the agreed scope.
- [x] Check the branch, file scope and links for the design commit.
- [ ] Get approval of the subscription controls and feed behaviour.
- [ ] Plan implementation and verification after design approval.

## Scratchpad

- GPT-6.3 Astra Fast: “Zet in agenda” saves one occurrence to Google Agenda or an iCalendar file. The agenda lists each series once and the event page shows up to four upcoming dates. The existing export gives each occurrence a stable ID even if its date changes.
- GPT-6.3 Astra Fast: The user wants visitors to discover available lessons and lectures while looking at their own calendar. Whether visitors should be able to narrow a subscription by city or language is still open.
- GPT-6.3 Astra Fast: The user chose one subscription to the entire agenda for v1. City, language and search filters do not narrow it. The current reader caps upcoming dates at four per series. The underlying schedule supports date ranges, breaks, moves and confirmation deadlines.
- GPT-6.3 Astra Fast: The user chose a [rolling 90 days](../../decisions/accepted/0011-calendar-subscription-window.md) for series and the proposal keeps all upcoming one-offs. Drafted the [short design](../../docs/superpowers/specs/2026-12-20-calendar-subscriptions-design.md) on `ai/calendar-subscriptions` from current `main`. The two earlier publishing records are unrelated and stay outside this commit.
- GPT-6.3 Astra Fast: Verified all eight local references across the three records and checked that no application files changed. The subscription controls, precise day boundaries and refresh behaviour await design approval.
