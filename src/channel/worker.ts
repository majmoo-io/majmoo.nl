import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { ZodError } from 'zod';
import { seriesInfo } from '../catalog/recurrence.ts';
import { bounds } from '../catalog/schedule.ts';
import { accept, authorized, reconcile, type Editor } from './delivery.ts';
import { decide, observe, prepare, type History, type Listing } from './drafts.ts';
import { Changed, type Store } from './store.ts';
import { TelegramError, type Telegram } from './telegram.ts';

function expired(item: Listing, now: Date) {
  const cutoff = new Date(now.getTime() - 30 * 86400_000);
  if (item.state === 'withdrawn') return item.revisedAt <= cutoff.getTime();
  if (!item.series) return bounds(item.details).expiresAt <= cutoff;
  if (item.series.stopped) return (item.series.settledAt ?? item.revisedAt) <= cutoff.getTime();
  return seriesInfo(item.series, item.details, cutoff).seriesStatus === 'ended';
}

function inspect(item: Listing, previous: History, now: Date) {
  try {
    const history = observe(item, previous, now);
    const draft = prepare(item, history, now);
    return { history, draft, purge: !draft && expired(item, now), manual: draft?.manual };
  } catch (error) {
    if (!(error instanceof ZodError || error instanceof RangeError)) throw error;
    return { history: previous, manual: true };
  }
}

export async function sweep(store: Store, api: Telegram, at?: Date, signal?: AbortSignal) {
  const clock = () => at?.getTime() ?? Date.now();
  let limitedUntil = await store.limitedUntil();
  for (const key of await store.keys()) {
    if (signal?.aborted) return;
    const entry = await store.load(key);
    const { item, delivery } = entry;
    const now = at ?? new Date();
    try {
      const { history, draft, manual, purge } = inspect(item, entry.history, now);
      if (purge) {
        await store.save({ ...entry, history: {}, delivery: { status: 'idle' }, excluded: true });
        continue;
      }
      if (entry.revision !== item.revision || !isDeepStrictEqual(history, entry.history)) {
        await store.save({ ...entry, history });
      }
      if (limitedUntil > clock()) continue;
      let reserved = false;
      await reconcile(delivery, manual ? { manual: true } : draft, {
        api, now: clock,
        async save(state) {
          await store.save({ ...entry, history, delivery: state }, reserved);
          if (state.limitedUntil) limitedUntil = state.limitedUntil;
          reserved = true;
        },
      });
    } catch (error) {
      if (!(error instanceof Changed)) throw error;
    }
  }
  await store.swept();
}

export async function handleUpdates(store: Store, api: Telegram, editor: Editor, at?: Date) {
  let offset = await store.offset();
  const updates = await api.updates(offset);
  await store.polled(false);
  for (const { update_id, callback_query: query } of updates) {
    if (update_id < offset) continue;
    let response: string | undefined;
    if (query && authorized(query, editor)) {
      response = 'Dit concept is gewijzigd of vervallen. Controleer het laatste bericht.';
      const key = await store.forMessage(query.message.message_id);
      if (key) {
        const entry = await store.load(key);
        const now = at ?? new Date();
        const { history, draft } = inspect(entry.item, entry.history, now);
        const decision = accept(query, editor, entry.delivery, draft);
        if (decision && draft) {
          try {
            await store.save({ ...entry, history: decide(history, draft, decision),
              delivery: { ...entry.delivery, status: 'retiring', decision } });
            response = decision === 'share' ? 'Gedeeld' : 'Overgeslagen';
          } catch (error) {
            if (!(error instanceof Changed)) throw error;
          }
        }
      }
    }
    offset = update_id + 1;
    await store.advance(offset);
    if (query && response) {
      try { await api.answer(query.id, response); }
      catch (error) { if (!(error instanceof TelegramError)) throw error; }
    }
  }
  return updates.length;
}

export async function command(store: Store, action: string, key: string, now = new Date()) {
  const entry = await store.load(key);
  const { item, delivery } = entry;
  if (action === 'retry') {
    if (!['failed', 'uncertain', 'manual'].includes(delivery.status)) throw new Error('No blocked delivery');
    await store.save({ ...entry, delivery: { ...delivery, status: 'retry', retryAt: 0 } });
    return;
  }
  if (delivery.status !== 'idle' && delivery.status !== 'uncertain' && delivery.status !== 'manual') {
    throw new Error('Resolve the pending draft first');
  }
  const first = prepare(item, {}, now);
  if (!first || (action !== 'prepare' && action !== 'shared')) throw new Error('No eligible listing');
  await store.save({ ...entry, excluded: false, delivery: { status: 'idle' },
    history: action === 'shared' ? decide({}, first, 'share') : {} });
}

export async function runWorker(store: Store, api: Telegram, editor: Editor, signal: AbortSignal) {
  if (!await store.acquire()) throw new Error('Worker already active');
  await store.activate();
  let failures = 0;
  while (!signal.aborted) {
    await sweep(store, api, undefined, signal);
    if (signal.aborted) return;
    try {
      await handleUpdates(store, api, editor);
      failures = 0;
    } catch (error) {
      if (!(error instanceof TelegramError)) throw error;
      await store.polled(true);
      const seconds = Math.max(error.retryAfter, Math.min(300, 2 ** ++failures));
      await delay(seconds * 1000, undefined, { signal }).catch(error => {
        if (!signal.aborted) throw error;
      });
    }
  }
}
