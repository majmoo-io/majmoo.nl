import { z } from 'zod';
import type { Draft } from './drafts.ts';

const callback = z.object({
  id: z.string(), from: z.object({ id: z.int() }), data: z.string(),
  message: z.object({ message_id: z.int(), chat: z.object({ type: z.string(), id: z.int() }) }),
});
const updates = z.array(z.object({ update_id: z.int(), callback_query: callback.optional().catch(undefined) }));
const sent = z.object({ message_id: z.int().positive() });
export type Callback = z.infer<typeof callback>;
export type Telegram = ReturnType<typeof telegram>;

export class TelegramError extends Error {
  kind: 'limited' | 'missing' | 'transient' | 'rejected';
  retryAfter: number;
  constructor(kind: TelegramError['kind'], retryAfter = 0) {
    super(`Telegram: ${kind}`);
    this.kind = kind;
    this.retryAfter = retryAfter;
  }
}

function content(draft: Draft, version: string) {
  const buttons = [
    { text: '✅ Gedeeld', callback_data: `share:${version}` },
    { text: '⏭️ Overslaan', callback_data: `skip:${version}` },
    ...(draft.url ? [{ text: '🔗 Bekijken', url: draft.url }] : []),
  ];
  return { text: draft.text, reply_markup: { inline_keyboard: [buttons] } };
}

export function telegram(token: string, chatId: string, transport = fetch) {
  async function post(method: string, payload: object): Promise<unknown> {
    try {
      const response = await transport(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        redirect: 'error', signal: AbortSignal.timeout(method === 'getUpdates' ? 25_000 : 10_000),
      });
      const body = await response.json();
      if (response.ok && body.ok === true) return body.result;
      if (body.error_code === 429) {
        const seconds = body.parameters?.retry_after;
        throw new TelegramError('limited', Number.isSafeInteger(seconds) ? seconds : 30);
      }
      if (method === 'editMessageText' && body.error_code === 400) {
        if (/message is not modified/i.test(body.description)) return true;
        if (/message to edit not found/i.test(body.description)) throw new TelegramError('missing');
      }
      if (body.error_code >= 400 && body.error_code < 500) throw new TelegramError('rejected');
      throw new TelegramError('transient');
    } catch (error) {
      // Transport errors may contain the token-bearing URL.
      if (error instanceof TelegramError) throw error;
      throw new TelegramError('transient');
    }
  }

  return {
    async send(draft: Draft, version: string) {
      const result = sent.safeParse(await post('sendMessage', { chat_id: chatId, ...content(draft, version) }));
      if (!result.success) throw new TelegramError('transient');
      return result.data.message_id;
    },
    async edit(messageId: number, draft: Draft | string, version: string) {
      const data = typeof draft === 'string' ? { text: draft, reply_markup: { inline_keyboard: [] } }
        : content(draft, version);
      await post('editMessageText', { chat_id: chatId, message_id: messageId, ...data });
    },
    async updates(offset: number) {
      const result = updates.safeParse(await post('getUpdates', { offset, timeout: 15, allowed_updates: ['callback_query'] }));
      if (!result.success) throw new TelegramError('transient');
      return result.data;
    },
    async answer(id: string, text: string) {
      await post('answerCallbackQuery', { callback_query_id: id, text });
    },
  };
}
