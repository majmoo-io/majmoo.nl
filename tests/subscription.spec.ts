import { Temporal } from '@js-temporal/polyfill';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { agent, createEvent, organisation } from './agent.ts';

async function feed(request: APIRequestContext) {
  const response = await request.get('/agenda.ics?stad=onbekend&taal=xx&q=missing');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^text\/calendar; charset=utf-8/i);
  expect(response.headers()['cache-control']).toBe('no-store');
  return (await response.text()).replaceAll('\r\n ', '').split('BEGIN:VEVENT\r\n').slice(1);
}

test('the public feed ignores filters and lists a distant event once until withdrawal', async ({ request }) => {
  const first = await organisation(request, 'De Bron');
  const second = await organisation(request, 'Partner');
  const item = await createEvent(request, { date: '2099-12-19', organiserIds: [first.id, second.id] });
  const expired = await createEvent(request, { date: '2000-01-01' });
  const entries = await feed(request);
  const matching = entries.filter(entry => entry.includes(`UID:${item.slug}@majmoo.nl`));
  expect(matching).toHaveLength(1);
  expect(matching[0]).toContain(`URL:https://majmoo.nl${new URL(item.url).pathname}`);
  expect(matching[0]).toContain('DTSTART;VALUE=DATE:20991219');
  expect(matching[0]).not.toContain(item.key);
  expect(entries.join('')).not.toContain(expired.slug);
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 1 })).ok()).toBe(true);
  expect((await feed(request)).join('')).not.toContain(item.slug);
});

test('a moved occurrence keeps its UID across refreshes and a cancellation disappears', async ({ request }) => {
  const day = Temporal.Now.plainDateISO('Europe/Amsterdam').add({ days: 2 });
  const date = day.toString();
  const moved = day.add({ days: 1 }).toString();
  const item = await createEvent(request, { date, kind: 'Les', recurrence: { frequency: 'weekly', weeks: 8 } });
  const uid = `UID:${item.slug}-${date}@majmoo.nl`;
  const before = (await feed(request)).filter(e => e.includes(item.slug));
  expect(before).toHaveLength(8);
  expect(before.find(e => e.includes(uid))).toContain('SEQUENCE:1');
  const revision = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: {
    recurrence: { exceptions: [
      { date, moveTo: moved, city: 'Leiden', spokenLanguages: ['en'] },
      { date: day.add({ days: 7 }).toString(), cancelled: true },
    ] },
  } });
  expect(revision.ok()).toBe(true);
  const after = (await feed(request)).filter(e => e.includes(item.slug));
  expect(after).toHaveLength(7);
  const entry = after.find(e => e.includes(uid));
  expect(entry).toContain('SEQUENCE:2');
  expect(entry).toContain(`DTSTART;VALUE=DATE:${moved.replaceAll('-', '')}`);
  expect(entry).toContain('LOCATION:Leiden');
  expect(entry).toContain('Voertaal: Engels');
  expect(after.join('')).not.toContain(`${item.slug}-${day.add({ days: 7 })}`);
  const single = await request.get(`${item.url}/${moved}.ics?les=${date}`);
  expect(await single.text()).toContain(uid);
});
