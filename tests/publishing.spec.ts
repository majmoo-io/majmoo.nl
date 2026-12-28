import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { eq, sql } from 'drizzle-orm';
import { db } from '../src/server/db.ts';
import { eventOrganisers, eventPaths, events, eventSpeakers } from '../src/server/schema.ts';
import { agent, createEvent, organisation } from './agent.ts';

const emptyDetails = {
  timeZone: 'Europe/Amsterdam', startTime: null, endTime: null, endDate: null,
  locationName: null, address: null, postalCode: null, city: null, organiserIds: [],
  showOrganiser: false,
  womenInPerson: null, menInPerson: null, online: null, spokenLanguages: null, livestreams: [],
};

async function find(request: APIRequestContext, title: string, date = '') {
  const response = await agent(request, 'GET', `events?${new URLSearchParams({ title, date })}`);
  expect(response.status()).toBe(200);
  return response.json();
}

async function invalid(response: APIResponse, field: string) {
  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({ field, code: expect.any(String), message: expect.any(String) });
}

async function snapshotOf(key: string) {
  const [event] = await db.select().from(events).where(eq(events.key, key));
  const speakers = await db.select({ id: eventSpeakers.speakerId, name: eventSpeakers.name })
    .from(eventSpeakers).where(eq(eventSpeakers.eventKey, key)).orderBy(eventSpeakers.position);
  const organisers = await db.select({ id: eventOrganisers.organisationId, name: eventOrganisers.name,
    description: eventOrganisers.description }).from(eventOrganisers)
    .where(eq(eventOrganisers.eventKey, key)).orderBy(eventOrganisers.position);
  return { ...event, speakers, organisers };
}

test('channel facts are private, validated, preserved on unrelated corrections and clearable', async ({ request }) => {
  const title = `Lezing ${randomUUID()}`;
  const fields = { afterPrayer: 'Maghrib', translationCredit: 'Nederlandse vertaling door Ustadh Ali.' } as const;
  const item = await createEvent(request, { title, date: '2099-01-01', ...fields });
  const patch = (revision: number, changes: object) => agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  await invalid(await patch(1, { afterPrayer: 'Morning' }), 'changes.afterPrayer');
  for (const translationCredit of ['  ', 'a\nb', 'x'.repeat(241), 'a\0b']) {
    await invalid(await patch(1, { translationCredit }), 'changes.translationCredit');
  }
  expect((await patch(1, { city: 'Leiden' })).status()).toBe(200);
  expect((await find(request, title))[0]).toMatchObject({ ...fields, revision: 2 });
  expect(await (await request.get(item.url)).text()).not.toContain(fields.translationCredit);
  expect((await patch(2, { afterPrayer: null, translationCredit: null })).status()).toBe(200);
  expect(await snapshotOf(item.key)).toMatchObject({ afterPrayer: null, translationCredit: null });
});

test('channel cancellations require explicit withdrawal intent and the current revision', async ({ request }) => {
  for (const cancelled of [true, false]) {
    const item = await createEvent(request, { date: '2099-01-01' });
    const remove = (revision: number) => agent(request, 'DELETE', `events/${item.key}`,
      { revision, ...(cancelled && { cancelled }) });
    expect((await remove(2)).status()).toBe(409);
    expect((await remove(1)).status()).toBe(200);
    expect(await snapshotOf(item.key)).toMatchObject({ state: 'withdrawn', cancelled });
    expect((await request.get(item.url)).status()).toBe(cancelled ? 200 : 404);
  }
});

test('remove a cancellation once without reopening the withdrawn listing', async ({ request }) => {
  for (const recurrence of [undefined, { frequency: 'weekly' as const }]) {
    const item = await createEvent(request, { date: '2099-01-01', recurrence });
    const path = `events/${item.key}`;
    const remove = (revision: number) => agent(request, 'DELETE', path, { revision });
    expect((await agent(request, 'DELETE', path, { revision: 1, cancelled: true })).status()).toBe(200);
    expect((await remove(1)).status()).toBe(409);
    expect((await agent(request, 'DELETE', path, { revision: 2, cancelled: true })).status()).toBe(409);
    expect((await agent(request, 'PATCH', path, { revision: 2, changes: { title: 'Terug' } })).status()).toBe(409);
    const removals = await Promise.all([remove(2), remove(2)]);
    expect(removals.map(r => r.status()).sort()).toEqual([200, 409]);
    expect(await snapshotOf(item.key)).toMatchObject({ state: 'withdrawn', cancelled: false, revision: 3 });
    expect((await remove(3)).status()).toBe(409);
    expect((await request.get(item.url)).status()).toBe(404);
    expect((await request.get(`/agenda/${item.slug}`, { maxRedirects: 0 })).status()).toBe(404);
  }
});

test('parallel retry', async ({ request, baseURL }) => {
  const topic = randomUUID();
  const input = { key: randomUUID(), title: `Les ${topic}`, date: '2027-01-15' };
  const [a, b] = await Promise.all([createEvent(request, input), createEvent(request, input)]);
  expect(a).toEqual(b);
  expect(a).toEqual({
    key: input.key, slug: expect.any(String), url: `${baseURL}/agenda/les-${topic}`, revision: 1, state: 'published',
    urls: [`${baseURL}/agenda/les-${topic}`],
  });
  const rows = await find(request, input.title, input.date);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toEqual({ ...a, ...emptyDetails, title: input.title, date: input.date, kind: 'Lezing', speakerIds: [] });
  expect(await find(request, input.title, '2027-01-16')).toEqual([]);
});

test('lookup and corrections preserve the advertised clock, and reject ambiguous zones', async ({ request }) => {
  const data = { key: randomUUID(), title: `Online ${randomUUID()}`, kind: 'Les', date: '2099-01-01',
    timeZone: 'Asia/Riyadh', startTime: '00:30', endTime: '02:30', online: true } as const;
  await invalid(await agent(request, 'POST', 'events', { ...data, timeZone: 'CST' }), 'timeZone');
  await invalid(await agent(request, 'POST', 'events', { ...data, date: '2027-03-14', timeZone: 'America/New_York' }), 'endTime');
  const receipt = await createEvent(request, data);
  expect(await createEvent(request, { ...data, timeZone: 'UTC' })).toEqual(receipt);
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${receipt.key}`, { revision, changes });
  await invalid(await patch(1, { timeZone: '+03:00' }), 'changes.timeZone');
  expect((await patch(1, { description: 'Les' })).status()).toBe(200);
  expect((await find(request, data.title, data.date))[0]).toMatchObject({ ...data, revision: 2 });
  expect(await find(request, data.title, '2098-12-31')).toEqual([]);
  expect((await snapshotOf(data.key)).sortAt).toEqual(new Date('2098-12-31T21:30Z'));
  expect((await patch(2, { timeZone: 'UTC' })).status()).toBe(200);
  expect((await patch(2, { timeZone: 'Europe/London' })).status()).toBe(409);
  expect(await snapshotOf(data.key)).toMatchObject({ timeZone: 'UTC', sortAt: new Date('2099-01-01T00:30Z') });
});

test('international series lookup uses the actual organiser date after moving a lesson', async ({ request }) => {
  const title = `Reeks ${randomUUID()}`;
  const item = await createEvent(request, { title, date: '2099-01-01', timeZone: 'Asia/Tokyo', startTime: '01:00',
    recurrence: { frequency: 'weekly' } });
  const response = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1,
    changes: { recurrence: { exceptions: [{ date: '2099-01-01', moveTo: '2099-01-02' }] } } });
  expect(response.status()).toBe(200);
  expect(await find(request, title, '2099-01-01')).toEqual([]);
  expect((await find(request, title, '2099-01-02'))[0]).toMatchObject({
    date: '2099-01-01', timeZone: 'Asia/Tokyo', nextDate: '2099-01-02', startTime: '01:00',
  });
});

test('livestreams require online and survive retries and unrelated edits until cleared', async ({ request }) => {
  const data = { key: randomUUID(), title: `Stream ${randomUUID()}`, date: '2099-01-01', kind: 'Les' } as const;
  const channel = { label: 'YouTube', url: 'https://youtube.com/@voorbeeld/live' };
  const links = [channel, { label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' }];
  const post = (values: object) => agent(request, 'POST', 'events', { ...data, ...values });
  await invalid(await post({ livestreams: links }), 'livestreams');
  await invalid(await post({ online: true, livestreams: [channel, channel] }), 'livestreams');
  await invalid(await post({ online: true, livestreams: [{ ...channel, url: 'javascript:alert(1)' }] }), 'livestreams.0.url');
  await invalid(await post({ online: true, livestreams: [{ ...channel, label: 'Kanaal\uD83D' }] }), 'livestreams.0.label');
  const item = await createEvent(request, { ...data, online: true, livestreams: links });
  expect(await createEvent(request, data)).toEqual(item);
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  expect((await patch(1, { city: 'Delft' })).status()).toBe(200);
  expect((await find(request, data.title))[0]).toMatchObject({ revision: 2, livestreams: links });
  expect((await patch(1, { livestreams: [] })).status()).toBe(409);
  expect((await patch(2, { online: null })).status()).toBe(200);
  await invalid(await patch(3, { livestreams: links }), 'livestreams');
  expect((await patch(3, { online: true })).status()).toBe(200);
  expect((await snapshotOf(item.key)).livestreams).toEqual([]);
});

test('archived one-off livestreams remain editable without unlocking attendance', async ({ request }) => {
  const item = await createEvent(request, { date: '2021-01-01', online: true });
  const links = [{ label: 'Telegram', url: 'https://t.me/voorbeeld' }];
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  expect((await patch(1, { livestreams: links })).status()).toBe(200);
  expect((await snapshotOf(item.key)).livestreams).toEqual(links);
  await invalid(await patch(2, { online: false, livestreams: [] }), 'online');
  expect((await patch(2, { livestreams: [] })).status()).toBe(200);
  expect(await snapshotOf(item.key)).toMatchObject({ revision: 3, livestreams: [], online: true });
});

test('a dated livestream correction keeps a move and separates lookup from the series default', async ({ request }) => {
  const title = `Stream ${randomUUID()}`;
  const date = '2099-01-01', lessonDate = '2099-01-02';
  const links = [{ label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' }];
  const replacement = [{ label: 'Telegram', url: 'https://t.me/voorbeeld' }];
  const move = { date, moveTo: lessonDate, city: 'Leiden' };
  const item = await createEvent(request, { title, date, online: true, livestreams: links,
    recurrence: { frequency: 'weekly', exceptions: [move] } });
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  const changes = { lessonDate, livestreams: replacement };
  for (const wrong of [{ ...changes, online: false }, { lessonDate }, { ...changes, lessonDate: date },
    { ...changes, lessonDate: '2099-01-03' }, { ...changes, stop: true }]) {
    expect((await patch(1, wrong)).status()).toBe(422);
  }
  expect((await patch(1, changes)).status()).toBe(200);
  expect((await patch(1, changes)).status()).toBe(409);
  expect((await find(request, title, lessonDate))[0]).toMatchObject({
    revision: 2, livestreams: links, lessonLivestreams: replacement,
    recurrence: { exceptions: [{ ...move, livestreams: replacement }] },
  });
  expect((await find(request, title, '2099-01-08'))[0].lessonLivestreams).toEqual(links);
  expect((await patch(2, { lessonDate, livestreams: [] })).status()).toBe(200);
  expect((await find(request, title, lessonDate))[0].lessonLivestreams).toEqual([]);
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 3 })).status()).toBe(200);
  expect((await patch(4, changes)).status()).toBe(409);
});

test('spoken languages survive retries and unrelated changes, and can be replaced or cleared', async ({ request }) => {
  const data = { key: randomUUID(), title: `Voertaal ${randomUUID()}`, date: '2099-01-01', kind: 'Les' } as const;
  await invalid(await agent(request, 'POST', 'events', { ...data, spokenLanguages: [] }), 'spokenLanguages');
  await invalid(await agent(request, 'POST', 'events', { ...data, spokenLanguages: ['mul'] }), 'spokenLanguages.0');
  const item = await createEvent(request, { ...data, spokenLanguages: ['NLD', 'ar', 'prs'] });
  expect(await createEvent(request, { ...data, spokenLanguages: ['tr'] })).toEqual(item);
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  const read = async () => (await find(request, data.title))[0];
  await invalid(await patch(1, { spokenLanguages: ['nl', 'NLD'] }), 'changes.spokenLanguages');
  expect((await patch(1, { city: 'Leiden' })).status()).toBe(200);
  expect(await read()).toMatchObject({ url: item.url, spokenLanguages: ['nl', 'ar', 'prs'] });
  expect((await patch(2, { spokenLanguages: ['RIF'] })).status()).toBe(200);
  expect((await patch(2, { spokenLanguages: null })).status()).toBe(409);
  expect(await read()).toMatchObject({ revision: 3, spokenLanguages: ['rif'] });
  expect((await patch(3, { spokenLanguages: null })).status()).toBe(200);
  expect(await read()).toMatchObject({ revision: 4, spokenLanguages: null });
});

test('a started one-off accepts only an equivalent ordered language list', async ({ request }) => {
  const item = await createEvent(request, { date: '2021-01-15', spokenLanguages: ['ar', 'nl'] });
  const patch = (changes: object) => agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes });
  await invalid(await patch({ spokenLanguages: ['nl', 'ar'] }), 'spokenLanguages');
  await invalid(await patch({ spokenLanguages: null, date: '2099-01-01' }), 'spokenLanguages');
  expect((await patch({ spokenLanguages: ['ARA', 'NL'], city: 'Delft' })).status()).toBe(200);
  expect(await snapshotOf(item.key)).toMatchObject({ spokenLanguages: ['ar', 'nl'], city: 'Delft' });
});

test('rescheduling a started one-off cannot unlock language or attendance changes', async ({ request }) => {
  const date = '2021-01-15';
  const item = await createEvent(request, { date, spokenLanguages: ['ar'], online: false });
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  expect(await (await patch(1, { date: '2099-01-15' })).json()).toEqual({ ...item, revision: 2 });
  await invalid(await patch(2, { date, spokenLanguages: ['nl'] }), 'spokenLanguages');
  await invalid(await patch(2, { online: true }), 'online');
  expect((await patch(2, { city: 'Leiden', spokenLanguages: ['ARA'] })).status()).toBe(200);
  await invalid(await patch(3, { spokenLanguages: null }), 'spokenLanguages');
  expect(await snapshotOf(item.key)).toMatchObject({
    revision: 3, date: '2099-01-15', city: 'Leiden', spokenLanguages: ['ar'], online: false,
  });
});

test('series lookup keeps the language default separate from corrected date exceptions', async ({ request }) => {
  const title = `Voertaal ${randomUUID()}`;
  const item = await createEvent(request, { title, date: '2099-01-01', spokenLanguages: ['tr'],
    recurrence: { frequency: 'weekly', exceptions: [{ date: '2099-01-08', spokenLanguages: null }] } });
  const patch = (spokenLanguages: string[]) => agent(request, 'PATCH', `events/${item.key}`, { revision: 1,
    changes: { recurrence: { exceptions: [{ date: '2099-01-01', spokenLanguages }] } } });
  expect((await patch(['nl', 'dut'])).status()).toBe(422);
  expect((await patch(['nl', 'ARA'])).status()).toBe(200);
  expect((await find(request, title))[0]).toMatchObject({ spokenLanguages: ['tr'], recurrence: { exceptions: [
    { date: '2099-01-08', spokenLanguages: null }, { date: '2099-01-01', spokenLanguages: ['nl', 'ar'] },
  ] } });
});

test('attendance answers are independent, clearable and never inferred from the address', async ({ request }) => {
  const title = `Deelname ${randomUUID()}`;
  const data = { title, kind: 'Les', key: randomUUID(), date: '2099-01-01', city: 'Leiden' } as const;
  await invalid(await agent(request, 'POST', 'events', { ...data, womenInPerson: 'false' }), 'womenInPerson');
  const item = await createEvent(request, { ...data, menInPerson: false, online: null });
  const read = async () => (await find(request, title))[0];
  expect(await read()).toMatchObject({ womenInPerson: null, menInPerson: false, online: null });
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${item.key}`, { revision, changes });
  await invalid(await patch(1, { menInPerson: 0 }), 'changes.menInPerson');
  expect((await patch(1, { womenInPerson: true, online: true })).status()).toBe(200);
  expect(await read()).toMatchObject({ womenInPerson: true, menInPerson: false, online: true });
  expect((await patch(2, { womenInPerson: null })).status()).toBe(200);
  expect((await patch(2, { online: false })).status()).toBe(409);
  expect(await read()).toMatchObject({ revision: 3, womenInPerson: null, menInPerson: false, online: true });
});

test('a started one-off keeps its attendance answers through corrections', async ({ request }) => {
  const item = await createEvent(request, { kind: 'Les', date: '2021-01-15', startTime: '19:30',
    womenInPerson: true, menInPerson: false });
  const before = await snapshotOf(item.key);
  const patch = (changes: object) => agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes });
  await invalid(await patch({ online: true }), 'online');
  await invalid(await patch({ womenInPerson: null, date: '2099-01-01' }), 'womenInPerson');
  await invalid(await patch({ menInPerson: true, title: 'Te laat' }), 'menInPerson');
  expect(await snapshotOf(item.key)).toEqual(before);
  const correction = await patch({ title: 'Verbeterde titel', womenInPerson: true, menInPerson: false, online: null });
  expect(await correction.json()).toEqual({ ...item, revision: 2 });
  expect(await snapshotOf(item.key)).toMatchObject({
    title: 'Verbeterde titel', womenInPerson: true, menInPerson: false, online: null,
  });
});

test('parallel occurrences reserve distinct readable paths, even after withdrawal', async ({ request, baseURL }) => {
  const org = await organisation(request, 'Moskee De Horizon');
  const topic = randomUUID().slice(0, 12);
  const input = { organiserIds: [org.id], title: `Kennis doorgeven: ${topic}`, date: '2027-01-15' };
  const root = `${baseURL}/${org.slug}/kennis-doorgeven-${topic}`;
  const records = await Promise.all(Array.from({ length: 3 }, () => createEvent(request, input)));
  expect(records.map(r => r.url).sort()).toEqual([root, `${root}-2027-01-15`, `${root}-2027-01-15-2`]);
  const first = records.find(r => r.url === root)!;
  const edited = await agent(request, 'PATCH', `events/${first.key}`, {
    revision: 1, changes: { title: 'Verbeterde titel', date: '2027-01-16' },
  });
  expect(await edited.json()).toMatchObject({ url: root, revision: 2 });
  expect((await createEvent(request, { ...input, key: first.key })).url).toBe(root);
  const removed = await agent(request, 'DELETE', `events/${first.key}`, { revision: 2 });
  expect(removed.ok()).toBe(true);
  expect((await createEvent(request, input)).url).toBe(`${root}-2027-01-15-3`);
});

test('co-organisers reserve one common suffix under contention', async ({ request, baseURL }) => {
  const a = await organisation(request, 'Centrum A');
  const b = await organisation(request, 'Centrum B');
  const data = { title: 'Les', date: '2027-01-15' };
  await createEvent(request, { ...data, organiserIds: [b.id] });
  const pairs = [[a, b], [b, a]];
  const records = await Promise.all(pairs.map(pair => createEvent(request, {
    ...data, organiserIds: pair.map(org => org.id),
  })));
  const suffixes = records.map((r, i) => {
    const slug = r.url.split('/').pop()!;
    expect(r.urls).toEqual(pairs[i].map(org => `${baseURL}/${org.slug}/${slug}`));
    return slug;
  });
  expect(suffixes.sort()).toEqual(['les-2027-01-15', 'les-2027-01-15-2']);
  expect((await createEvent(request, { ...data, organiserIds: [a.id] })).url).toBe(`${baseURL}/${a.slug}/les`);
});

test('membership edits keep bookmarks and recover primary order', async ({ request, baseURL }) => {
  const a = await organisation(request, 'Samen');
  const b = await organisation(request, 'Samen');
  const title = 'Les 2027-01-15';
  const first = await createEvent(request, { title, organiserIds: [a.id] });
  await createEvent(request, { title, organiserIds: [b.id] });
  const edit = (revision: number, organiserIds: string[], extra = {}) =>
    agent(request, 'PATCH', `events/${first.key}`, { revision, changes: { organiserIds, ...extra } });
  // The fallback /agenda namespace is shared with previous test runs.
  const topic = randomUUID();
  const both = await edit(1, [a.id, b.id], { title: `Nieuw ${topic}`, date: '2027-01-16', postalCode: '3011 AB' });
  const urls = [a, b].map(org => `${baseURL}/${org.slug}/nieuw-${topic}-2027-01-16`);
  expect(await both.json()).toMatchObject({ url: urls[0], urls });
  expect((await edit(1, [])).status()).toBe(409);
  await invalid(await edit(2, [a.id, a.id.toUpperCase()]), 'organiserIds');
  await invalid(await edit(2, [randomUUID()]), 'organiserIds');
  expect(await (await edit(2, [b.id, a.id])).json()).toMatchObject({ url: urls[1], urls: [...urls].reverse() });
  const match = (await find(request, 'Nieuw', '2027-01-16')).find((r: { key: string }) => r.key === first.key);
  expect(match).toMatchObject({ revision: 3, organiserIds: [b.id, a.id], postalCode: '3011 AB' });
  expect(new URL((await (await edit(3, [])).json()).url).pathname).toMatch(/^\/agenda\//);
  expect(await (await edit(4, [a.id, b.id])).json()).toMatchObject({ urls });
});

test('readable paths are ASCII, support accents, reserved names and UUID-shaped titles', async ({ request }) => {
  const id = randomUUID();
  const org = await organisation(request, 'API');
  const organised = await createEvent(request, {
    organiserIds: [org.id], title: `Één / les: درس! ${id}`,
  });
  expect(new URL(organised.url).pathname).toBe(`/${org.slug}/een-les-${id}`);
  const ambiguous = await createEvent(request, { title: organised.slug });
  expect(new URL(ambiguous.url).pathname).toBe(`/agenda/activiteit-${organised.slug}`);
  // The shared /agenda namespace may already hold these names from earlier runs.
  const folded = await createEvent(request, { title: 'Dalil ı İstanbul ʿAmr' });
  expect(new URL(folded.url).pathname).toMatch(/^\/agenda\/dalil-i-istanbul-amr(-\d{4}-\d{2}-\d{2}(-\d+)?)?$/);
  const arabic = await createEvent(request, { title: 'الدرس الأول' });
  expect(new URL(arabic.url).pathname).toMatch(/^\/agenda\/activiteit(-\d{4}-\d{2}-\d{2}(-\d+)?)?$/);
});

test('a historical address redirects to the current one, also with a date, and keeps its cover', async ({ request }) => {
  // A past series, so that a dated archive link exists.
  const date = '2021-02-03';
  const item = await createEvent(request, { title: `Oud ${randomUUID()}`, date: '2021-01-06',
    recurrence: { frequency: 'weekly', confirmEveryMonths: 1 } });
  await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
    'publishedAt', ${Date.parse('2021-01-07T10:00Z')}::bigint, 'confirmedFrom', '2021-01-07')` })
    .where(eq(events.key, item.key));
  // Unique per run, as the old function would have produced it.
  const old = `/agenda/oud-ʿpad-${item.key}`;
  await db.insert(eventPaths).values({ path: old, eventKey: item.key, position: null });
  const canonical = new URL(item.url).pathname;
  const redirect = await request.get(encodeURI(old), { maxRedirects: 0 });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers().location).toBe(canonical);
  const dated = await request.get(`${encodeURI(old)}/${date}`, { maxRedirects: 0 });
  expect(dated.status()).toBe(302);
  expect(dated.headers().location).toBe(`${canonical}/${date}`);
  const moved = await request.get(`/og${encodeURI(old)}.jpg`, { maxRedirects: 0 });
  expect(moved.status()).toBe(302);
  expect(moved.headers().location).toMatch(new RegExp(`^/og${canonical}\\.jpg\\?v=[a-f0-9]+$`));
  const cover = await request.get(`/og${encodeURI(old)}.jpg`);
  expect(cover.status()).toBe(200);
  expect(cover.headers()['content-type']).toBe('image/jpeg');
  const datedMove = await request.get(`/og${encodeURI(old)}/${date}.jpg`, { maxRedirects: 0 });
  expect(datedMove.status()).toBe(302);
  expect(datedMove.headers().location).toMatch(new RegExp(`^/og${canonical}/${date}\\.jpg\\?v=[a-f0-9]+$`));
  const datedCover = await request.get(`/og${encodeURI(old)}/${date}.jpg`);
  expect(datedCover.status()).toBe(200);
  expect(datedCover.headers()['content-type']).toBe('image/jpeg');

  // Calendar downloads only exist for upcoming lessons, so use a future event.
  const upcoming = await createEvent(request, { title: `Oud ${randomUUID()}`, date: '2099-01-01' });
  const oldUpcoming = `/agenda/oud-ʿpad-${upcoming.key}`;
  await db.insert(eventPaths).values({ path: oldUpcoming, eventKey: upcoming.key, position: null });
  const calendar = await request.get(`${encodeURI(oldUpcoming)}/2099-01-01.ics`);
  expect(calendar.status()).toBe(200);
  expect(calendar.headers()['content-type']).toContain('text/calendar');
  const url = (await calendar.text()).match(/^URL:(.+)$/m)?.[1]?.trim();
  expect(new URL(url!).pathname).toBe(new URL(upcoming.url).pathname);
});

test('one series key controls exceptions, confirmation, lookup by actual date and stopping', async ({ request }) => {
  const title = `Reeks ${randomUUID()}`;
  const input = { key: randomUUID(), title, kind: 'Les', date: '2099-01-01',
    recurrence: { frequency: 'weekly', confirmEveryMonths: 3 } };
  const create = () => agent(request, 'POST', 'events', input);
  const published = await create();
  expect(published.status()).toBe(200);
  const { url } = await published.json();
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${input.key}`, { revision, changes });
  const move = (moveTo: string) => ({ recurrence: { exceptions: [{ date: '2099-01-08', moveTo, city: 'Leiden' }] } });
  expect((await patch(1, move('2099-01-15'))).status()).toBe(422);
  expect((await patch(1, move('2098-12-30'))).status()).toBe(422);
  expect((await patch(1, { date: '2099-01-02' })).status()).toBe(422);
  expect((await patch(1, move('2099-01-09'))).ok()).toBe(true);
  expect((await patch(1, { stop: true })).status()).toBe(409);
  expect(await find(request, title, '2099-01-08')).toEqual([]);
  expect((await find(request, title, '2099-01-09'))[0]).toMatchObject({
    revision: 2, url, confirmBy: '2099-04-01', nextDate: '2099-01-01', seriesStatus: 'active',
    recurrence: { ...input.recurrence, ...move('2099-01-09').recurrence },
  });
  expect((await find(request, title, '2099-03-12'))).toHaveLength(1);
  expect((await patch(2, { confirm: true })).ok()).toBe(true);
  expect((await patch(3, { stop: true })).ok()).toBe(true);
  expect((await find(request, title))[0]).toMatchObject({ revision: 4, seriesStatus: 'stopped', nextDate: null });
  expect((await patch(4, { confirm: true })).status()).toBe(422);
  expect(await (await create()).json()).toMatchObject({ revision: 4, url });
});

test('a historical clock gap cannot invalidate future time changes', async ({ request }) => {
  const listing = await createEvent(request, { date: '2024-03-31', startTime: '03:30', endTime: '04:00',
    recurrence: { frequency: 'weekly' } });
  const patch = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${listing.key}`, { revision, changes });
  const edit = await patch(1, { startTime: '02:30' });
  expect(edit.status()).toBe(200);
  expect(await edit.json()).toEqual({ ...listing, revision: 2 });
  const before = await snapshotOf(listing.key);
  expect(before.startTime).toBe('02:30');
  expect((await patch(2, { endTime: '02:00', organiserIds: [] })).status()).toBe(422);
  expect(await snapshotOf(listing.key)).toEqual(before);
});

test('revision lifecycle', async ({ request }) => {
  const input = { key: `les.~_${randomUUID()}`, title: `Origineel ${randomUUID()}`, date: '2026-12-18' };
  const original = await createEvent(request, input);
  const path = `events/${input.key}`;
  const title = `Correctie ${randomUUID()}`;
  const edited = await agent(request, 'PATCH', path, { revision: 1, changes: { title } });
  expect(edited.status()).toBe(200);
  const current = { ...original, revision: 2 };
  expect(await edited.json()).toEqual(current);
  expect(await createEvent(request, input)).toEqual(current);
  expect(await find(request, title.toLowerCase(), input.date)).toEqual([
    { ...current, ...emptyDetails, title, kind: 'Lezing', date: input.date, speakerIds: [] },
  ]);
  expect(await find(request, input.title)).toEqual([]);
  expect((await agent(request, 'PATCH', path, { revision: 1, changes: { title: 'Te laat' } })).status()).toBe(409);
  expect((await agent(request, 'DELETE', path, { revision: 1 })).status()).toBe(409);
  const withdrawn = await agent(request, 'DELETE', path, { revision: 2 });
  expect(withdrawn.status()).toBe(200);
  const retry = await createEvent(request, input);
  expect(retry).toMatchObject({ state: 'withdrawn', revision: 3 });
  expect(retry).toEqual({ ...original, revision: 3, state: 'withdrawn' });
  expect(await withdrawn.json()).toEqual(retry);
  expect(await find(request, title)).toEqual([{ ...retry, ...emptyDetails, title, kind: 'Lezing', date: input.date, speakerIds: [] }]);
  expect((await agent(request, 'PATCH', path, { revision: 3, changes: { title: 'Terug' } })).status()).toBe(409);
  expect((await agent(request, 'DELETE', path, { revision: 3 })).status()).toBe(409);
});

test('only one concurrent mutation can use a revision', async ({ request }) => {
  const { key } = await createEvent(request);
  const [a, b] = await Promise.all([
    agent(request, 'PATCH', `events/${key}`, { revision: 1, changes: { title: 'Wijziging' } }),
    agent(request, 'DELETE', `events/${key}`, { revision: 1 }),
  ]);
  expect([a.status(), b.status()].sort()).toEqual([200, 409]);
  expect(await createEvent(request, { key })).toEqual(await (a.ok() ? a : b).json());
});

test('historical snapshots', async ({ request }) => {
  const originalAddress = 'Dorpsstraat 1';
  const { id } = await organisation(request, 'Centrum', {
    address: 'Singel 11', city: 'Rotterdam', description: 'Stichting',
  });
  const a = await (await agent(request, 'POST', 'speakers', { name: 'Yusuf' })).json();
  const b = await (await agent(request, 'POST', 'speakers', { name: 'Ali' })).json();
  const input = { key: randomUUID(), locationName: 'Zaal', organiserIds: [id], address: originalAddress,
    city: 'Leiden', speakerIds: [a.id, b.id] };
  const { key } = await createEvent(request, input);
  const patch = (revision: number, changes: unknown) =>
    agent(request, 'PATCH', `events/${key}`, { revision, changes });

  const placeUpdate = await agent(request, 'PATCH', `organisations/${id}`, {
    name: 'Nieuw', address: 'Singel 2', city: 'Utrecht', description: 'Gewijzigd',
  });
  expect(placeUpdate.status()).toBe(200);
  expect((await agent(request, 'PATCH', `speakers/${a.id}`, { name: 'Y. Ali' })).status()).toBe(200);
  expect((await patch(1, { title: 'Nieuwe titel' })).status()).toBe(200);
  const snapshot = await snapshotOf(key);
  expect(snapshot.address).toBe(originalAddress);
  expect(snapshot).toMatchObject({
    locationName: 'Zaal', city: 'Leiden', organisers: [{ id, name: 'Centrum', description: 'Stichting' }],
    speakers: [{ id: a.id, name: 'Yusuf' }, { id: b.id, name: 'Ali' }],
  });
  expect(await createEvent(request, input)).toMatchObject({ key, revision: 2 });
  expect((await patch(2, { address: 'Plein 3', city: 'Delft', organiserIds: [id] })).status()).toBe(200);
  expect(await snapshotOf(key)).toMatchObject({
    address: 'Plein 3', city: 'Delft', organisers: [{ id, name: 'Nieuw', description: 'Gewijzigd' }],
  });
  const updated = await patch(3, { address: null, city: null, speakerIds: [b.id, a.id], organiserIds: [] });
  expect(updated.status()).toBe(200);
  expect(await snapshotOf(key)).toMatchObject({
    address: null, city: null, organisers: [],
    speakers: [{ id: b.id, name: 'Ali' }, { id: a.id, name: 'Y. Ali' }],
  });
  expect((await patch(4, { speakerIds: [], locationName: null })).status()).toBe(200);
  expect(await snapshotOf(key)).toMatchObject({ speakers: [], address: null, city: null, locationName: null });
});

test('recover ordered speaker links by title and date and extend them after a rename', async ({ request, baseURL }) => {
  const [a, b, extra] = await Promise.all(['Ali', 'Ali', 'Maryam'].map(async name => {
    const response = await agent(request, 'POST', 'speakers', { name });
    expect(response.status()).toBe(201);
    return (await response.json()).id as string;
  }));
  const subject = randomUUID();
  const title = `Sprekers ${subject}`;
  const date = '2099-12-18';
  // Identical names and reverse UUID order force recovery by link position.
  const speakerIds = [a, b].sort().reverse();
  const [first, second] = speakerIds;
  const created = await createEvent(request, { title, date, speakerIds });
  const { key, slug } = created;
  const url = `${baseURL}/agenda/sprekers-${subject}`;
  const receipt = { key, slug, url, urls: [url], state: 'published' };
  expect(created).toEqual({ ...receipt, revision: 1 });
  expect((await agent(request, 'PATCH', `speakers/${first}`, { name: 'Y. Ali' })).status()).toBe(200);
  const edit = await agent(request, 'PATCH', `events/${key}`, { revision: 1, changes: { startTime: '19:30' } });
  expect(await edit.json()).toEqual({ ...receipt, revision: 2 });
  expect((await snapshotOf(key)).speakers[0].name).toBe('Ali');

  const matches = await find(request, title, date);
  expect(matches).toEqual([{ ...receipt, ...emptyDetails, revision: 2, title, kind: 'Lezing', date, startTime: '19:30', speakerIds }]);
  const [found] = matches;
  const extended = await agent(request, 'PATCH', `events/${found.key}`, {
    revision: found.revision, changes: { speakerIds: [...found.speakerIds, extra] },
  });
  expect(await extended.json()).toEqual({ ...receipt, revision: 3 });
  expect(await find(request, title, date)).toEqual([{ ...found, revision: 3, speakerIds: [first, second, extra] }]);
  expect((await snapshotOf(key)).speakers).toEqual([
    { id: first, name: 'Y. Ali' }, { id: second, name: 'Ali' }, { id: extra, name: 'Maryam' },
  ]);
});

test('reject blank address and city overrides on create', async ({ request }) => {
  const data = { title: `Zaal ${randomUUID()}`, kind: 'Les', date: '2027-01-15' };
  for (const field of ['address', 'city']) {
    for (const value of ['', ' \t ']) {
      await invalid(await agent(request, 'POST', 'events', { ...data, key: randomUUID(), [field]: value }), field);
    }
  }
  expect(await find(request, data.title)).toEqual([]);
});

test('reject blank location fields on patch', async ({ request }) => {
  const { key, revision } = await createEvent(request, { address: 'Singel 11', city: 'Leiden' });
  for (const field of ['locationName', 'address', 'postalCode', 'city']) {
    for (const value of ['', ' \t ']) {
      const response = await agent(request, 'PATCH', `events/${key}`, { revision, changes: { [field]: value } });
      await invalid(response, `changes.${field}`);
    }
  }
  expect(await snapshotOf(key)).toMatchObject({ revision, address: 'Singel 11', city: 'Leiden' });
});

test('accept a routable 200-character key and reject one extra character', async ({ request }) => {
  const key = randomUUID().padEnd(200, '~');
  const created = await createEvent(request, { key });
  const edited = await agent(request, 'PATCH', `events/${key}`, { revision: 1, changes: { title: 'Avondles' } });
  expect(await edited.json()).toEqual({ ...created, key, revision: 2 });
  await invalid(await agent(request, 'POST', 'events', {
    key: `${key}x`, title: 'Te lang', kind: 'Les', date: '2027-01-15',
  }), 'key');
});

test('validate the merged local schedule before changing any fields', async ({ request }) => {
  const { key } = await createEvent(request, {
    date: '2027-07-14', startTime: '23:30', endDate: '2027-07-15', endTime: '01:30',
  });
  const patch = (revision: number, changes: unknown) =>
    agent(request, 'PATCH', `events/${key}`, { revision, changes });
  await invalid(await patch(1, { endDate: null }), 'endTime');
  await invalid(await patch(1, { speakerIds: [randomUUID()], date: '2027-07-13' }), 'speakerIds');
  expect((await patch(1, { endTime: '01:45' })).status()).toBe(200);
  expect(await snapshotOf(key)).toMatchObject({
    date: '2027-07-14', startTime: '23:30', endDate: '2027-07-15', endTime: '01:45',
    sortAt: new Date('2027-07-14T21:30Z'), expiresAt: new Date('2027-07-14T23:45Z'),
  });
  expect((await patch(2, { startTime: null, endTime: null, endDate: null })).status()).toBe(200);
  expect(await snapshotOf(key)).toMatchObject({
    startTime: null, endTime: null, endDate: null,
    sortAt: new Date('2027-07-13T22:00Z'), expiresAt: new Date('2027-07-14T22:00Z'),
  });
});

test('invalid submissions and unauthorised requests create no listings', async ({ request }) => {
  const data = { key: randomUUID(), title: `Ongeldig ${randomUUID()}`, kind: 'Les', date: '2026-12-18' };
  const { id } = await organisation(request, 'Zaal');
  const speaker = await (await agent(request, 'POST', 'speakers', { name: 'Ali' })).json();
  const post = (values: object) => agent(request, 'POST', 'events', { ...data, ...values });
  expect((await request.post('/api/private/events', { data })).status()).toBe(401);
  expect((await request.get('/api/private/events')).status()).toBe(401);
  await invalid(await post({ speakerIds: [randomUUID()] }), 'speakerIds');
  await invalid(await post({ speakerIds: [speaker.id, speaker.id.toUpperCase()] }), 'speakerIds');
  await invalid(await post({ venueId: randomUUID() }), 'venueId');
  await invalid(await post({ organiserId: id }), 'organiserId');
  await invalid(await post({ organiserIds: [randomUUID()] }), 'organiserIds');
  await invalid(await post({ organiserIds: [id, id.toUpperCase()] }), 'organiserIds');
  await invalid(await post({ date: '2026-02-30' }), 'date');
  await invalid(await post({ date: '0000-01-01' }), 'date');
  await invalid(await post({ description: 'a\0b' }), 'description');
  await invalid(await post({ key: 'a/b' }), 'key');
  expect(await find(request, data.title)).toEqual([]);
});

test('only authenticated edits with valid keys and editable fields are accepted', async ({ request }) => {
  const original = await createEvent(request);
  const path = `events/${original.key}`;
  const data = { revision: 1, changes: { title: 'Nieuwe titel' } };
  expect((await request.patch(`/api/private/${path}`, { data })).status()).toBe(401);
  expect((await request.delete(`/api/private/${path}`, { data: { revision: 1 } })).status()).toBe(401);
  expect((await agent(request, 'PATCH', 'events/a/b', data)).status()).toBe(400);
  expect((await agent(request, 'DELETE', 'events/a%20b', { revision: 1 })).status()).toBe(400);
  expect((await agent(request, 'PATCH', path, '{')).status()).toBe(400);
  for (const changes of [{ key: 'x' }, { slug: randomUUID() }, { state: 'withdrawn' }, { revision: 3 },
    { date: null }, { speakerIds: null }, {}]) {
    expect((await agent(request, 'PATCH', path, { revision: 1, changes })).status()).toBe(422);
  }
  expect(await createEvent(request, { key: original.key })).toEqual(original);
});
