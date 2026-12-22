# WhatsApp channel drafts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Dutch WhatsApp copy in a private Telegram chat and base corrections on the last post confirmed by the editor.

**Architecture:** Persist explicit editorial facts with the event. A separate Node process reads committed events, compares them with durable sharing records, edits pending messages and handles Telegram callbacks. First activation quietly excludes the existing catalogue until the editor opts individual listings in.

**Tech Stack:** Node 24, TypeScript, PostgreSQL, Drizzle, postgres.js, Zod, Temporal, fetch, Vitest and Playwright.

**Spec:** [Approved design](../specs/2026-12-22-whatsapp-channel-drafts-design.md)

## Global Constraints

- Preserve the public UI, previews, feeds, publishing receipts and existing clients.
- Use one canonical link, Dutch display times and confirmed facts. Preserve WhatsApp asterisks.
- Never send to WhatsApp. No Telegram requests from the web process or automated tests.
- Worker off by default. Allow one designated private chat and editor. Keep secrets and personal details out of logs.
- Use isolated test data and synthetic Telegram responses. Leave the existing development server and its data available.
- Commit locally on `ai/majmoo-whatsapp-drafts`; production configuration and activation are separate.

## Review Focus

1. A cleared per-date translation or prayer must survive unrelated edits and must not leak into public event copy.
2. Skipping a speaker change must keep it out of a subsequent time update, even after restart.
3. Cancellation of the last remaining date must survive loss of the next occurrence and expire on the correct Dutch day.
4. An old callback after a new stream destination with identical visible text must be rejected; a flyer revision alone should keep the button valid.
5. A lost send acknowledgement or second worker must never blindly replay a new message.

---

### Task 1: Capture the facts in the publishing API

**Files:** `src/catalog/{event,recurrence}.ts`, `src/server/{events,schema,event-details}.ts`, `src/pages/api/private/events/[...key].ts`, `drizzle/0014_channel_facts.sql` and generated metadata. Tests in `tests/{publishing,migration}.spec.ts` and `tests/recurrence.test.ts`.

**Interfaces:** Extend `EventInput`, `Details` and dated changes with optional `afterPrayer` (Fajr, Dhuhr, Asr, Maghrib, Isha) and `translationCredit` (one nonblank line, max 240 characters). Extend `withdraw(key: string, revision: number, cancelled = false): Promise<Receipt>`. Keep the lookup shape for omitted facts.

- [ ] Write the failing API and recurrence tests. Assert private round trips, omission, null clearing, exception reset, malformed inputs, cancellation intent, revision conflicts and old records.

```ts
expect((await find(request, title))[0]).toMatchObject({afterPrayer: 'Maghrib', translationCredit: credit})
expect(onDate(series, template, overrideDate)?.translationCredit).toBeUndefined()
expect(await snapshotOf(key)).toMatchObject({state: 'withdrawn', cancelled: true})
```

- [ ] Run `npm test -- recurrence` and `npm run e2e -- publishing.spec.ts -g 'channel'`; confirm the missing facts cause failures.
- [ ] Add nullable columns, default `cancelled` to false, generate migration `npm run db:generate -- --name channel_facts` and review SQL. Parse `cancelled: true` only on DELETE. Carry private facts through creation, correction, occurrence inheritance, frozen dates and authenticated lookup. Leave public templates alone.
- [ ] Run `npm run db:test`, the recurrence tests and `npm run e2e -- publishing.spec.ts migration.spec.ts`. Expect all green on the separate test database.
- [ ] Commit `feat(publishing): capture prayer, translation and cancellation details`.

### Task 2: Prepare and compare announcements

**Files:** Create `src/channel/{drafts,copy}.ts` and `tests/channel-drafts.test.ts`. Reuse `src/catalog/{schedule,recurrence,languages,location}.ts`.

**Interfaces:** Export `Listing` (event key, URL, revision, revision time, state, cancellation flag, `Details`, speaker IDs and optional `Series`), `History` (confirmed facts and skipped values), `Draft` (text, optional URL, compared facts and affected fields), `prepare(listing: Listing, history: History, now: Date): Draft | undefined` and `decide(history: History, draft: Draft, action: 'share' | 'skip'): History`. Keep generation deterministic. Compare the data behind the message as well as the text.

- [ ] Add tests for the three Dutch examples, all event types, international, untimed and prayer-relative dates, unknown attendance, overnight dates, long text and all change categories. Exercise a skip followed by an unrelated update, multiple edits, a reversal, explicit stop, withdrawal, cancellation of the final date, restoration, and an exception beyond the next four lessons.

```ts
expect(first.text).toContain('Maghrib is om 16:35 uur. De lezing begint na het gebed.')
expect(timeOnly.text).toContain('20:15 uur in plaats van 19:30 uur')
expect(timeOnly.text).not.toContain('Spreker')
expect(prepare(original, shared, now)).toBeUndefined()
expect(cancelled.text).toContain('🔴 *Geannuleerd*')
expect(prepare(lastCancelled, shared, nextDutchDay)).toBeUndefined()
```

- [ ] Run `npm test -- channel-drafts` and verify the missing module fails.
- [ ] Implement `prepare` and `decide` in `drafts.ts`. Compare practical fields by listing and original date, including explicit exceptions and stream destinations. Avoid expanding open-ended series. Evaluate deadlines with Temporal and compare regular dates at the same instant. Omit past history, prose and artwork from saved facts.
- [ ] Format Dutch text in `copy.ts` using the spec's labels and examples. Keep one complete canonical URL when available and stay within 4,096 characters. Flag copy that cannot fit for manual review.
- [ ] Run `npm test -- channel-drafts` and `npm run check`; expect all assertions to pass and no type errors.
- [ ] Commit `feat(channel): draft Dutch announcements and corrections from shared details`.

### Task 3: Deliver drafts and validate Telegram decisions

**Files:** Create `src/channel/{telegram,delivery}.ts` and `tests/channel-delivery.test.ts`.

**Interfaces:** `telegram(token: string, chatId: string, transport = fetch)` exposes `send`, `edit`, `updates` and `answer` over the Bot API. Export `Delivery` (pending draft, version token, message ID, send/retry status), `reconcile(current: Delivery, desired: Draft | undefined, io: DeliveryIO): Promise<void>` and `accept(query: Callback, editor: Editor, current: Delivery, desired: Draft | undefined): 'share' | 'skip' | undefined`. Inject Telegram, a clock and `save(delivery: Delivery): Promise<void>` through `DeliveryIO` so a send reservation is saved before network I/O.

- [ ] Add an injected fake transport. Check literal WhatsApp formatting, actions, stale and duplicate callbacks, invalid user or chat, a changed URL with unchanged copy, flyer-only edits, rate limits, a lost response and a definitively missing message.

```ts
expect(methods).toEqual(['sendMessage', 'editMessageText'])
expect(Buffer.byteLength(button.callback_data)).toBeLessThanOrEqual(64)
expect(afterTimeout.status).toBe('uncertain')
expect(afterStaleTap.history).toEqual(before.history)
```

- [ ] Run `npm test -- channel-delivery`; verify the missing module fails.
- [ ] Implement JSON POSTs to the fixed Telegram host. Reject redirects, set timeouts, redact errors. Use a short opaque token for action buttons, edit in place and retire superseded buttons. Retry known safe failures with capped backoff and `retry_after`; hold uncertain sends for reconciliation. Match sender, chat type, chat ID, message ID, action and current draft before `decide`.
- [ ] Run `npm test -- channel-delivery` and `npm run check`. Verify all requests used the fake transport.
- [ ] Commit `feat(channel): deliver editable Telegram drafts and check confirmations`.

### Task 4: Run the worker independently and document operations

**Files:** `src/server/schema.ts`, `drizzle/0015_channel_delivery.sql` and metadata, `src/channel/{store,worker,main}.ts`, `tests/channel-worker.spec.ts`, `Dockerfile`, `package.json`, `README.md`.

**Interfaces:** Create a per-event `channel_drafts` record for `History`, `Delivery`, observed revision, exclusion and retention, plus a singleton `channel_worker` for activation and update offset. `runWorker(store: Store, api: Telegram, editor: Editor, signal: AbortSignal): Promise<void>` uses one dedicated connection for ownership. `node src/channel/main.ts` runs the worker or the operator commands `status`, `prepare`, `shared` and `retry` with an event key where relevant. Require `CHANNEL_ENABLED=true`, `CHANNEL_DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_EDITOR_ID` and `SITE_ORIGIN` for delivery.

- [ ] Use a temporary PostgreSQL schema in the isolated Playwright database, synthetic listings and a fake Telegram service. Check quiet bootstrap, opt-in, restart, duplicate consumers, callbacks racing edits, manual recovery, stale buttons, offline publishing and 30-day cleanup.

```ts
expect(sentAfterActivation).toHaveLength(0)
expect(sentAfterRestart).toHaveLength(1)
expect(await secondWorkerOwnsLock()).toBe(false)
expect(await loadHistory(key)).toEqual(confirmed)
```

- [ ] Run `npm run e2e -- channel-worker.spec.ts`; confirm missing worker functionality fails.
- [ ] Generate `npm run db:generate -- --name channel_delivery` and review SQL. Implement quiet initialisation in one transaction, consistent catalogue reads including saved speaker IDs and active paths, a singleton advisory lock, durable callback and delivery state, and removal of expired payloads without replay. Persist decisions before advancing the Telegram offset.
- [ ] Implement the separate worker with a 15-second sweep, long polling, safe shutdown, operator commands and validated configuration. Package only required Node 24 TypeScript modules and dependencies. Keep web startup unchanged.
- [ ] Document launch, secret handling, least privileges, network restrictions, status, manual reconciliation, rollback, private data retention, and the approval required before a phone check. Include publishing examples for the new inputs.
- [ ] Run `npm run db:test`, `npm run check`, `npm test`, `npm run build`, `E2E_BUILT=1 npm run e2e`, and a disabled worker smoke check. Expect no errors and no live Telegram requests. Verify `git diff --check`.
- [ ] Commit `feat(channel): persist Telegram draft state and add an opt-in worker`.

## Plan review

- [x] Checked the approved design against tasks 1 to 4, including existing listings, opt-in and recovery. The private phone check remains a separate activation step.
- [x] Checked each task's files, red and green commands, interfaces and intended commit.
- [x] Matched the five review cases to tasks 1, 2, 2, 3 and 4 respectively. Kept implementation bodies out of the plan.
