import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { Draft } from './drafts.ts';
import { TelegramError, type Callback, type Telegram } from './telegram.ts';

export type Editor = { chatId: string; userId: string };
export type Delivery = {
  status: 'idle' | 'ready' | 'retiring' | 'uncertain' | 'retry' | 'failed' | 'manual';
  draft?: Draft; version?: string; messageId?: number; decision?: 'share' | 'skip';
  recreated?: boolean; attempts?: number; retryAt?: number; limitedUntil?: number;
};
export type DeliveryIO = { api: Telegram; now(): number; save(delivery: Delivery): Promise<void> };

function matches(a?: Draft, b?: Draft) {
  return a?.text === b?.text && a?.url === b?.url && isDeepStrictEqual(a?.changes, b?.changes);
}

export function authorized(query: Callback, editor: Editor) {
  return query.message.chat.type === 'private' && String(query.message.chat.id) === editor.chatId &&
    String(query.from.id) === editor.userId;
}

export function accept(query: Callback, editor: Editor, current: Delivery, desired: Draft | undefined) {
  if (!authorized(query, editor) || current.status !== 'ready' || !desired || !current.version ||
    current.messageId !== query.message.message_id || !matches(current.draft, desired)) return;
  if (query.data === `share:${current.version}`) return 'share';
  if (query.data === `skip:${current.version}`) return 'skip';
}

function retirement(current: Delivery) {
  if (!current.decision) return 'Dit concept is vervallen.';
  const result = current.decision === 'share' ? '✅ Gedeeld' : '⏭️ Overgeslagen';
  const text = `${result}\n\n${current.draft?.text ?? ''}`;
  return text.length <= 4096 ? text : result;
}

export async function reconcile(current: Delivery, desired: Draft | { manual: true } | undefined, io: DeliveryIO): Promise<void> {
  if (current.status === 'uncertain' || current.status === 'failed' || (current.retryAt ?? 0) > io.now()) return;
  const draft = current.decision || desired?.manual ? undefined : desired;
  const empty: Delivery = { status: desired?.manual ? 'manual' : 'idle' };
  if (!draft && !current.messageId) {
    if (current.status !== empty.status) await io.save(empty);
    return;
  }
  const same = draft && matches(current.draft, draft);
  if (same && current.status === 'ready') return;
  const version = same && current.version || randomUUID();
  const pending: Delivery = {
    status: current.messageId ? 'retry' : 'uncertain', draft: current.decision ? current.draft : draft,
    decision: current.decision, version, messageId: current.messageId, recreated: current.recreated,
  };
  // Edits can be replayed. A send without a recorded reply needs a human to check the chat.
  await io.save(pending);
  let messageId = current.messageId;
  try {
    if (messageId) await io.api.edit(messageId, draft ?? retirement(current), version);
    else messageId = await io.api.send(draft!, version);
  } catch (error) {
    if (!(error instanceof TelegramError)) throw error;
    if (error.kind === 'missing' && !draft) return io.save(empty);
    if (error.kind === 'missing') {
      return io.save({ status: current.recreated ? 'failed' : 'retry', recreated: true });
    }
    if (error.kind === 'rejected') return io.save({ ...pending, status: 'failed' });
    if (error.kind === 'transient' && !messageId) return;
    const attempts = (current.attempts ?? 0) + 1;
    const delay = Math.max(error.retryAfter, Math.min(300, 2 ** attempts));
    const retryAt = io.now() + delay * 1000;
    return io.save({ ...pending, status: 'retry', attempts, retryAt,
      limitedUntil: error.kind === 'limited' ? retryAt : undefined });
  }
  await io.save(draft ? { ...pending, status: 'ready', messageId } : empty);
}
