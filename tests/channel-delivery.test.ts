import { expect, it } from 'vitest';
import { prepare, type Listing } from '../src/channel/drafts.ts';
import { accept, reconcile, type Delivery } from '../src/channel/delivery.ts';
import { telegram, type Callback } from '../src/channel/telegram.ts';

const editor = { chatId: '23', userId: '23' };
const listing: Listing = {
  key: 'lesson', url: 'https://majmoo.nl/agenda/les', state: 'published',
  revision: 1, revisedAt: 0, cancelled: false, speakerIds: [],
  details: { title: 'Les', kind: 'Les', date: '2099-01-01', speakers: [], organisers: [], online: true },
};
function draft(channel = 'a', revision = 1) {
  return prepare({ ...listing, revision, details: { ...listing.details, livestreams: [
    { label: 'Live', url: `https://example.test/${channel}` },
  ] } }, {}, new Date(0))!;
}
const original = draft();
const changed = draft('b', 2);
const query = (version: string): Callback => ({
  id: 'callback', data: `share:${version}`, from: { id: 23 },
  message: { message_id: 7, chat: { id: 23, type: 'private' } },
});

function fake() {
  const methods: string[] = [];
  const bodies: Record<string, unknown>[] = [];
  const writes: Delivery[] = [];
  const replies: (Error | object)[] = [];
  const api = telegram('123:secret', editor.chatId, async (url, options) => {
    expect(String(url)).toMatch(/^https:\/\/api.telegram.org\/bot123:secret\//);
    expect(options).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(options?.signal).toBeDefined();
    methods.push(String(url).split('/').pop()!);
    bodies.push(JSON.parse(String(options?.body)));
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return Response.json(reply ?? { ok: true, result: { message_id: 7 } });
  });
  return { api, methods, bodies, writes, replies,
    now: () => 1000, save: async (state: Delivery) => { writes.push(JSON.parse(JSON.stringify(state))); },
    last: () => writes.at(-1)! };
}
const idle: Delivery = { status: 'idle' };

it('reserves first, sends literal copy, leaves flyer revisions alone and refreshes hidden destination changes', async () => {
  const io = fake();
  await reconcile(idle, original, io);
  const ready = io.last();
  expect(io.writes[0].status).toBe('uncertain');
  expect(ready).toMatchObject({ status: 'ready', messageId: 7 });
  const share = `share:${ready.version}`;
  expect(Buffer.byteLength(share)).toBeLessThanOrEqual(64);
  expect(io.bodies[0]).toEqual({
    chat_id: '23', text: original.text,
    reply_markup: { inline_keyboard: [[
      { text: '✅ Gedeeld', callback_data: share },
      { text: '⏭️ Overslaan', callback_data: `skip:${ready.version}` },
      { text: '🔗 Bekijken', url: listing.url },
    ]] },
  });
  await reconcile(ready, draft('a', 2), io);
  expect(io.methods).toEqual(['sendMessage']);
  expect(changed.text).toBe(original.text);
  await reconcile(ready, changed, io);
  expect(io.methods).toEqual(['sendMessage', 'editMessageText']);
  expect(io.bodies[1].message_id).toBe(7);
  expect(io.last().version).not.toEqual(ready.version);
  expect(accept(query(ready.version!), editor, io.last(), changed)).toBeUndefined();
  await reconcile(io.last(), undefined, io);
  expect(io.bodies[2]).toMatchObject({ reply_markup: { inline_keyboard: [] } });
  expect(io.last()).toEqual(idle);
});

it('checks sender, private chat, message, action, version and latest facts before accepting a tap', async () => {
  const io = fake();
  await reconcile(idle, original, io);
  const current = io.last();
  const tap = query(current.version!);
  expect(accept(tap, editor, current, draft('a', 4))).toBe('share');
  expect(accept({ ...tap, data: `skip:${current.version}` }, editor, current, original)).toBe('skip');
  expect(accept(tap, editor, current, changed)).toBeUndefined();
  expect(accept(tap, editor, current, undefined)).toBeUndefined();
  for (const bad of [
    { from: { id: 2 } }, { data: 'share:stale' }, { data: `bad:${current.version}` },
    { message: { ...tap.message, message_id: 5 } },
    { message: { ...tap.message, chat: { type: 'group', id: 23 } } },
    { message: { ...tap.message, chat: { type: 'private', id: 24 } } },
  ]) expect(accept({ ...tap, ...bad }, editor, current, original)).toBeUndefined();
  const decided: Delivery = { ...current, status: 'retiring', decision: 'share' };
  expect(accept(tap, editor, decided, original)).toBeUndefined();
  await reconcile(decided, changed, io);
  expect(io.bodies[1].text).toContain('Gedeeld');
  expect(io.last()).toEqual(idle);
  await reconcile(io.last(), changed, io);
  expect(io.methods).toEqual(['sendMessage', 'editMessageText', 'sendMessage']);
});

it('does not send an incomplete message or add a dead link', async () => {
  const io = fake();
  await reconcile(idle, { ...original, manual: true, text: '' }, io);
  expect(io.methods).toHaveLength(0);
  expect(io.last().status).toBe('manual');
  await reconcile(io.last(), { ...original, text: 'Geannuleerd', url: undefined }, io);
  expect(JSON.stringify(io.bodies[0])).not.toContain('Bekijken');
});

it('never blindly resends a new draft after a timeout, missing ID or interrupted save', async () => {
  for (const failure of [new Error('secret'), { ok: true, result: {} }, { ok: false, error_code: 502 }]) {
    const io = fake();
    io.replies.push(failure);
    await reconcile(idle, original, io);
    expect(io.last().status).toBe('uncertain');
    await reconcile(io.last(), changed, io);
    await reconcile(io.writes[0], original, io);
    expect(io.methods).toEqual(['sendMessage']);
    expect(JSON.stringify(io.writes)).not.toContain('secret');
  }
});

it('respects retry_after and safely retries an ambiguous edit with the same buttons', async () => {
  const io = fake();
  io.replies.push({ ok: false, error_code: 429, parameters: { retry_after: 90 } });
  await reconcile(idle, original, io);
  expect(io.last()).toMatchObject({ status: 'retry', retryAt: 91000 });
  await reconcile(io.last(), changed, io);
  expect(io.methods).toHaveLength(1);
  io.now = () => 92000;
  await reconcile(io.last(), original, io);
  io.replies.push(new Error('timeout'));
  await reconcile(io.last(), changed, io);
  const retry = io.last();
  expect(retry.status).toBe('retry');
  io.now = () => retry.retryAt!;
  io.replies.push({ ok: false, error_code: 400, description: 'Bad Request: message is not modified: identical' });
  await reconcile(retry, changed, io);
  expect(io.bodies[3]).toEqual(io.bodies[2]);
  expect(io.last().status).toBe('ready');
});

it('recreates a definitely deleted message at most once', async () => {
  const io = fake();
  const missing = { ok: false, error_code: 400, description: 'Bad Request: message to edit not found' };
  await reconcile(idle, original, io);
  io.replies.push(missing);
  await reconcile(io.last(), changed, io);
  await reconcile(io.last(), changed, io);
  io.replies.push(missing);
  await reconcile(io.last(), original, io);
  await reconcile(io.last(), original, io);
  expect(io.methods).toEqual(['sendMessage', 'editMessageText', 'sendMessage', 'editMessageText']);
  expect(io.last().status).toBe('failed');
});

it('long polls only for callbacks, answers separately and keeps request secrets out of errors', async () => {
  const io = fake();
  io.replies.push({ ok: true, result: [{ update_id: 9, callback_query: query('abc') }] });
  expect(await io.api.updates(9)).toMatchObject([{ update_id: 9 }]);
  expect(io.bodies[0]).toMatchObject({ offset: 9, allowed_updates: ['callback_query'], timeout: 15 });
  await io.api.answer('callback', 'Gedeeld');
  expect(io.methods).toEqual(['getUpdates', 'answerCallbackQuery']);
  io.replies.push(new Error('https://api.telegram.org/bot123:secret/getUpdates'));
  await expect(io.api.updates(10)).rejects.toThrow(/^Telegram: transient$/);
});
