import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { openStore } from '../src/channel/store.ts';
import { command, handleUpdates, runWorker, sweep } from '../src/channel/worker.ts';
import { telegram, TelegramError } from '../src/channel/telegram.ts';

const editor = { chatId: '23', userId: '23' };
const now = new Date('2027-01-01T10:00Z');
const origin = 'https://majmoo.nl';
const tap = (update_id: number, message_id: number, data: string, user = 23) => ({
  update_id, callback_query: { id: String(update_id), from: { id: user }, data,
    message: { message_id, chat: { id: 23, type: 'private' } } },
});

async function setup() {
  expect(process.env.DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
  const schema = `worker_${randomUUID().replaceAll('-', '')}`;
  const db = postgres(process.env.TEST_DATABASE_URL!, { connection: { search_path: schema }, onnotice: () => {} });
  await db`create schema ${db(schema)}`;
  for (const name of ['events', 'event_speakers', 'event_organisers', 'event_paths']) {
    await db`create table ${db(name)} (like public.${db(name)} including defaults including indexes)`;
  }
  const ddl = readFileSync('drizzle/0015_channel_delivery.sql', 'utf8').replaceAll('"public".', `"${schema}".`);
  for (const statement of ddl.split('--> statement-breakpoint')) if (statement.trim()) await db.unsafe(statement);
  async function publish(key: string) {
    await db`insert into events (key, title, kind, date, start_time, sort_at, expires_at, online, livestreams)
      values (${key}, 'Een les', 'Les', '2027-01-13', '19:30', '2027-01-13 18:30Z', '2027-01-13 23:00Z', true,
        '[{"label":"Live","url":"https://example.test/a"}]')`;
    await db`insert into event_paths values (${`/alias/${key}`}, ${key}, 1), (${`/primaire/${key}`}, ${key}, 0)`;
    await db`insert into event_speakers values (${key}, gen_random_uuid(), 0, 'Sheikh Ali')`;
  }
  const sent: { text: string; message_id: number; reply_markup: { inline_keyboard: { callback_data: string }[][] } }[] = [];
  const methods: string[] = [];
  const updates: ReturnType<typeof tap>[] = [];
  const answers: string[] = [];
  let loseReply = false;
  const server = createServer(async (req, res) => {
    let json = '';
    for await (const chunk of req) json += chunk;
    const body = JSON.parse(json);
    const method = req.url!.split('/').pop()!;
    methods.push(method);
    let result: unknown = true;
    if (method === 'sendMessage' || method === 'editMessageText') {
      body.message_id ??= sent.length + 1;
      sent.push(body);
      if (loseReply) {
        loseReply = false;
        return res.destroy();
      }
      result = body;
    } else if (method === 'getUpdates') result = updates.splice(0);
    else if (method === 'answerCallbackQuery') answers.push(body.text);
    res.end(JSON.stringify({ ok: true, result }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test listener');
  const api = telegram('fake', editor.chatId, (url, opts) =>
    fetch(`http://127.0.0.1:${address.port}${new URL(String(url)).pathname}`, opts));
  const store = await openStore(db, origin);
  return {
    db, store, api, methods, publish, sent, answers, updates, lose: () => { loseReply = true; },
    async close() {
      server.close();
      await store.close();
      await db`drop schema ${db(schema)} cascade`;
      await db.end();
    },
  };
}

test('one worker quietly registers existing events, honours individual opt-in and resumes after downtime', async () => {
  const f = await setup();
  const { db, store, api, sent, publish } = f;
  try {
    await publish('excluded');
    await publish('old');
    await publish('already');
    expect(await store.acquire()).toBe(true);
    await store.activate();
    const other = await openStore(db, origin);
    expect(await other.acquire()).toBe(false);
    await other.close();
    await sweep(store, api, now);
    expect(sent).toHaveLength(0);
    await command(store, 'prepare', 'old', now);
    await command(store, 'shared', 'already', now);
    await sweep(store, api, now);
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain('Sheikh Ali');
    expect(sent[0].text).toContain(`${origin}/primaire/old`);
    await store.close();
    await publish('new');
    await db`update events set start_time = '20:00', revision = 2 where key in ('excluded','already')`;
    const restarted = await openStore(db, origin);
    try {
      expect(await restarted.acquire()).toBe(true);
      await restarted.activate();
      await sweep(restarted, api, now);
      await sweep(restarted, api, now);
      expect(sent).toHaveLength(3);
      expect(sent.find(m => m.text.includes('/already'))?.text).toContain('20:00 uur in plaats van 19:30 uur');
      expect(sent.find(m => m.text.includes('/new'))?.text).toContain('Nieuwe les');
      expect(sent.some(m => m.text.includes('/excluded'))).toBe(false);
    } finally { await restarted.close(); }
  } finally { await f.close(); }
});

test('racing stream edits invalidate taps; a flyer revision keeps them valid and duplicate decisions are harmless', async () => {
  const f = await setup();
  const { db, store, api, updates, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('new');
    await sweep(store, api, now);
    const button = (i: number, action = 0) => sent[i].reply_markup.inline_keyboard[0][action].callback_data;
    await db`update events set revision = 2, livestreams = '[{"label":"Live","url":"https://example.test/b"}]'`;
    updates.push(tap(40, 1, button(0), 44), tap(41, 1, button(0)));
    await handleUpdates(store, api, editor, now);
    expect(f.answers).toHaveLength(1);
    expect(f.answers[0]).toContain('gewijzigd');
    expect((await store.load('new')).history.shared).toBeUndefined();
    await sweep(store, api, now);
    expect(sent[1].message_id).toBe(1);
    expect(button(1)).not.toBe(button(0));
    await db`update events set revision = 3, flyer_version = gen_random_uuid(), flyer_type = 'image/jpeg'`;
    updates.push(tap(42, 1, button(1)), tap(43, 1, button(1), 23));
    await handleUpdates(store, api, editor, now);
    expect(await store.offset()).toBe(44);
    expect((await store.load('new')).history.shared?.details.livestreams?.[0].url).toBe('https://example.test/b');
    await sweep(store, api, now);
    expect(sent.at(-1)?.reply_markup.inline_keyboard).toEqual([]);
    await db`update events set revision = 4, start_time = '21:00'`;
    await sweep(store, api, now);
    const i = sent.length - 1;
    expect(sent[i].message_id).not.toBe(1);
    expect(sent[i].text).toContain('Wijziging');
    updates.push(tap(44, sent[i].message_id, button(i, 1)));
    await handleUpdates(store, api, editor, now);
    await sweep(store, api, now);
    await sweep(store, api, now);
    expect(sent.at(-1)?.text).toContain('Overgeslagen');
    expect((await store.load('new')).history.shared?.details.startTime).toBe('19:30');
    await db`update events set state = 'withdrawn', revision = 5, cancelled = true, revised_at = ${now}`;
    await sweep(store, api, now);
    expect(sent.at(-1)?.text).toContain('Geannuleerd');
    expect(sent.at(-1)?.reply_markup.inline_keyboard[0]).toHaveLength(2);
    await db`update events set cancelled = false, revision = 6, revised_at = ${now}`;
    await sweep(store, api, now);
    expect(sent.at(-1)?.text).toBe('Dit concept is vervallen.');
    expect((await store.load('new')).delivery).toEqual({ status: 'idle' });
    await sweep(store, api, new Date('2027-02-15T12:00Z'));
    const purged = await store.load('new');
    expect(purged.history).toEqual({});
    expect(purged.delivery).toEqual({ status: 'idle' });
    expect(purged.excluded).toBe(true);
  } finally { await f.close(); }
});

test('a lost send is visible privately and held for manual recovery while publishing continues', async () => {
  const f = await setup();
  const { store, api, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('lost');
    f.lose();
    await sweep(store, api, now);
    await f.publish('other');
    await sweep(store, api, now);
    expect(sent).toHaveLength(2);
    const status = JSON.stringify(await store.status());
    expect(status).toContain('uncertain');
    expect(status).not.toContain('Sheikh Ali');
    await command(store, 'retry', 'lost', now);
    await sweep(store, api, now);
    expect(sent).toHaveLength(3);
    await expect(command(store, 'retry', 'other', now)).rejects.toThrow();
    await f.db`update events set revision = 2, state = 'withdrawn' where key = 'other'`;
    await sweep(store, api, now);
    expect(sent.at(-1)?.text).toContain('vervallen');
    expect((await store.load('other')).delivery.status).toBe('idle');
  } finally { await f.close(); }
});

test('a concurrent revision before reservation or confirmation cannot bind a stale draft', async () => {
  const f = await setup();
  const { db, store, api, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('new');
    const racingStore = { ...store, async save(...args: Parameters<typeof store.save>) {
      await db`update events set revision = revision + 1, city = 'Utrecht'`;
      await store.save(...args);
    } };
    await sweep(racingStore, api, now);
    expect(sent).toHaveLength(0);
    await sweep(store, api, now);
    expect(sent[0].text).toContain('Utrecht');
    f.updates.push(tap(111, 1, sent[0].reply_markup.inline_keyboard[0][0].callback_data));
    await handleUpdates(racingStore, api, editor, now);
    expect((await store.load('new')).history.shared).toBeUndefined();
    expect(f.answers[0]).toContain('gewijzigd');
  } finally { await f.close(); }
});

test('a failed retirement is retried without losing the decision or resending the announcement', async () => {
  const f = await setup();
  const { store, api, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('new');
    await sweep(store, api, now);
    f.updates.push(tap(11, 1, sent[0].reply_markup.inline_keyboard[0][0].callback_data));
    await handleUpdates(store, api, editor, now);
    f.lose();
    await sweep(store, api, now);
    await sweep(store, api, new Date(now.getTime() + 15000));
    expect((await store.load('new')).delivery.status).toBe('idle');
    expect(f.methods.filter(m => m === 'sendMessage')).toHaveLength(1);
    expect(sent.at(-1)?.text).toContain('Gedeeld');
    await command(store, 'prepare', 'new', now);
    await sweep(store, api, now);
    expect(sent.at(-1)?.text).toContain('Nieuwe les');
  } finally { await f.close(); }
});

test('an unreadable date is flagged for review without blocking other listings or polling', async () => {
  const f = await setup();
  const { db, store, api, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('bad');
    await f.publish('good');
    await db`update events set start_time = '25:01' where key = 'bad'`;
    await sweep(store, api, now);
    expect((await store.load('bad')).delivery.status).toBe('manual');
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain('/good');
    await db`update events set revision = 2, start_time = '20:01' where key = 'bad'`;
    await sweep(store, api, now);
    expect(sent[1].text).toContain('20:01');
  } finally { await f.close(); }
});

test('operator retry replaces an explicitly missing message after the one automatic replacement', async () => {
  const f = await setup();
  const { db, store, api, sent } = f;
  const missing = { ...api, async edit() { throw new TelegramError('missing'); } };
  try {
    await store.acquire();
    await store.activate();
    await f.publish('new');
    await sweep(store, api, now);
    for (const city of ['Utrecht', 'Leiden']) {
      await db`update events set revision = revision + 1, city = ${city}`;
      await sweep(store, missing, now);
      await sweep(store, missing, now);
    }
    expect(sent).toHaveLength(2);
    expect((await store.load('new')).delivery.status).toBe('failed');
    await command(store, 'retry', 'new', now);
    await sweep(store, missing, now);
    expect(sent).toHaveLength(3);
    expect(sent[2].text).toContain('Leiden');
  } finally { await f.close(); }
});

test('a Telegram rate limit blocks other drafts in the same chat across restarts', async () => {
  const f = await setup();
  const { db, store, api, sent } = f;
  try {
    await store.acquire();
    await store.activate();
    await f.publish('first');
    await f.publish('second');
    let attempts = 0;
    await sweep(store, { ...api, async send() {
      attempts++;
      throw new TelegramError('limited', 90);
    } }, now);
    expect(attempts).toBe(1);
    await store.close();
    const restarted = await openStore(db, origin);
    try {
      await restarted.acquire();
      await sweep(restarted, api, new Date(now.getTime() + 89_000));
      expect(sent).toHaveLength(0);
      await sweep(restarted, api, new Date(now.getTime() + 90_000));
      expect(sent).toHaveLength(2);
    } finally { await restarted.close(); }
  } finally { await f.close(); }
});

test('the daemon takes ownership, sweeps and polls, then stops on shutdown', async () => {
  const f = await setup();
  const controller = new AbortController();
  try {
    const api = { ...f.api, async updates(offset: number) {
      const result = await f.api.updates(offset);
      controller.abort();
      return result;
    } };
    await runWorker(f.store, api, editor, controller.signal);
    expect(f.methods).toEqual(['getUpdates']);
    expect(await f.store.status()).toMatchObject({ active: true, pollError: false });
  } finally { await f.close(); }
});
