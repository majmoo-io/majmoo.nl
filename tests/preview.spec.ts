import { expect, test, type Page } from '@playwright/test';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '../src/server/db.ts';
import { events } from '../src/server/schema.ts';
import { agent, createEvent, organisation } from './agent.ts';

test.use({ javaScriptEnabled: false });

async function card(page: Page, path: string, canonical: string) {
  expect((await page.goto(path))?.status()).toBe(200);
  const tags = await page.locator('head meta[content]').evaluateAll(nodes =>
    Object.fromEntries(nodes.map(el => [el.getAttribute('property') || el.getAttribute('name'), el.getAttribute('content')])));
  expect(tags).toMatchObject({
    'og:site_name': 'Majmoo.nl', 'og:locale': 'nl_NL', 'og:type': 'website',
    'og:url': `https://majmoo.nl${canonical}`, 'og:title': expect.stringContaining('Majmoo.nl'),
    'og:image': expect.stringMatching(/^https:\/\/majmoo\.nl\/og\/.+\.jpg\?v=[a-f0-9]+$/),
    'og:image:type': 'image/jpeg', 'og:image:width': '1200', 'og:image:height': '630',
    'og:image:alt': expect.stringMatching(/\S/), 'og:description': expect.stringMatching(/\S/),
    'twitter:card': 'summary_large_image',
  });
  for (const field of ['title', 'image', 'image:alt', 'description']) {
    expect(tags[`twitter:${field}`]).toBe(tags[`og:${field}`]);
  }
  expect(tags.description).toBe(tags['og:description']);
  const image = new URL(tags['og:image']!);
  const local = image.pathname + image.search;
  const response = await page.request.get(local);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/jpeg');
  expect(response.headers()['cache-control']).toBe('no-store');
  const bytes = await response.body();
  expect(await sharp(bytes).metadata()).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
  return { tags, local, bytes };
}

test('agenda and archive have distinct covers independent of filters', async ({ page }) => {
  const agenda = await card(page, '/?q=privé', '/');
  const archive = await card(page, '/afgelopen?stad=Utrecht', '/afgelopen');
  expect(agenda.tags['og:title']).toContain('Islamitische lessen en lezingen');
  expect(archive.tags['og:title']).toContain('Afgelopen');
  expect(agenda.bytes.equals(archive.bytes)).toBe(false);
  expect(agenda.local).toBe((await card(page, '/', '/')).local);
  expect(JSON.stringify(agenda.tags)).not.toContain('privé');
});

test('Arabic titles keep a clean address and their own dated cover', async ({ page, request }) => {
  const event = await createEvent(request, { title: 'الدرس الأول', date: '2099-12-19', kind: 'Les' });
  const path = new URL(event.url).pathname;
  expect(path).toMatch(/^\/agenda\/activiteit/);
  expect(path).not.toContain('%');
  const { tags, local } = await card(page, event.url, path);
  expect(local).toContain(`/og${path}.jpg`);
  expect(tags['og:image:alt']).toContain('الدرس الأول');
  expect(tags['og:description']).toBe('Zaterdag 19 december 2099 · Online');
  expect(tags['og:image:alt']).toContain('Zaterdag 19 december 2099 · Online');
});

test('co-organisers share a versioned cover which changes on correction and disappears on withdrawal', async ({ request, page }) => {
  const a = await organisation(request, 'De Maan');
  const b = await organisation(request, 'De Zon');
  const title = 'Ümit & "Kennis" <lezing>';
  const event = await createEvent(request, { title, date: '2099-12-18', startTime: '18:20',
    city: 'Amsterdam', organiserIds: [a.id, b.id] });
  const canonical = new URL(event.url).pathname;
  const first = await card(page, event.urls[1], canonical);
  expect(first.tags['og:title']).toContain(title);
  expect(first.tags['og:description']).toContain('18:20 · Amsterdam');
  expect(first.tags['og:description']).toContain('De Maan, De Zon');
  expect(first.tags['og:image:alt']).toContain('De Maan, De Zon');
  expect(JSON.stringify(first.tags)).not.toContain('Organisatie:');
  expect(first.tags['og:image:alt']).toContain(title);
  expect((await card(page, event.url, canonical)).local).toBe(first.local);
  expect((await request.head(first.local)).headers()['content-type']).toBe('image/jpeg');
  expect((await request.get(first.local + 'bad')).status()).toBe(404);
  const key = `events/${event.key}`;
  expect((await agent(request, 'PATCH', key, { revision: 1, changes: { startTime: '19:30' } })).ok()).toBe(true);
  const updated = await card(page, event.url, canonical);
  expect(updated.local).not.toBe(first.local);
  expect(updated.bytes.equals(first.bytes)).toBe(false);
  expect(updated.tags['og:description']).toContain('19:30');
  expect((await request.get(first.local)).status()).toBe(404);
  expect((await agent(request, 'DELETE', key, { revision: 2 })).ok()).toBe(true);
  expect((await page.goto(event.url))?.status()).toBe(404);
  await expect(page.locator('meta[property^="og:"],meta[name^="twitter:"]')).toHaveCount(0);
  const withdrawn = await request.get(updated.local);
  expect(withdrawn.status()).toBe(404);
  expect(withdrawn.headers()['cache-control']).toBe('no-store');
});

test('notice image changes and disappears on removal through both organiser links', async ({ page, request }) => {
  const a = await organisation(request, 'De Bron');
  const b = await organisation(request, 'De Maan');
  for (const recurrence of [undefined, { frequency: 'weekly' as const }]) {
    const item = await createEvent(request, { date: '2099-01-01', title: 'Samen leren', city: 'Leiden',
      organiserIds: [a.id, b.id], startTime: '19:30', recurrence });
    const canonical = new URL(item.url).pathname;
    const previous = await card(page, item.url, canonical);
    const path = `events/${item.key}`;
    expect((await agent(request, 'DELETE', path, { revision: 1, cancelled: true })).status()).toBe(200);
    const notice = await card(page, item.urls[1], canonical);
    const scope = recurrence ? /Geannuleerd.*resterende lessen/i : /Geannuleerd.*1 januari 2099/;
    await expect(page).toHaveTitle(scope);
    for (const key of ['og:title', 'og:description', 'og:image:alt']) {
      expect(notice.tags[key]).toMatch(scope);
      expect(notice.tags[key]).not.toMatch(/19:30|Leiden/);
    }
    expect((await card(page, item.url, canonical)).local).toBe(notice.local);
    expect(previous.bytes.equals(notice.bytes)).toBe(false);
    expect((await request.get(previous.local)).status()).toBe(404);
    expect((await agent(request, 'DELETE', path, { revision: 2 })).status()).toBe(200);
    for (const url of [...item.urls, notice.local]) expect((await request.get(url)).status()).toBe(404);
    expect((await request.head(notice.local)).status()).toBe(404);
  }
});

test('only a cancellation of the displayed lesson changes the series preview', async ({ page, request }) => {
  const item = await createEvent(request, { date: '2099-01-01', kind: 'Les', recurrence: {
    frequency: 'weekly', exceptions: [{ date: '2099-01-01', moveTo: '2099-01-02' }],
  } });
  const path = new URL(item.url).pathname;
  const previous = await card(page, path, path);
  async function cancel(revision: number, date: string) {
    const response = await agent(request, 'PATCH', `events/${item.key}`, { revision, changes: {
      recurrence: { exceptions: [{ date, cancelled: true }] },
    } });
    expect(response.status()).toBe(200);
    return card(page, path, path);
  }
  expect((await cancel(1, '2099-01-08')).local).toBe(previous.local);
  const notice = await cancel(2, '2099-01-01');
  expect(notice.tags['og:title']).toMatch(/^Geannuleerd.*2 januari 2099/);
  expect((await request.get(previous.local)).status()).toBe(404);
});

test('series use the displayed lesson time and place, including a moved lesson', async ({ page, request }) => {
  const org = await organisation(request, 'Stichting Onderwijs');
  const next = await createEvent(request, { date: '2099-01-01', kind: 'Les', city: 'Leiden', organiserIds: [org.id],
    startTime: '19:00',
    recurrence: { frequency: 'weekly', exceptions: [{ date: '2099-01-01', moveTo: '2099-01-02', city: 'Delft', startTime: '20:15' }] } });
  const active = await card(page, next.url, new URL(next.url).pathname);
  for (const field of ['og:description', 'og:image:alt']) {
    expect(active.tags[field]).toContain('2 januari 2099 · 20:15 · Delft · Stichting Onderwijs');
    expect(active.tags[field]).not.toMatch(/19:00|Leiden|Organisatie:/);
  }
  await expect(page.getByRole('main')).toContainText('2 januari 2099');
});

test('a paused series still shows its location and dated archive links retain their dates', async ({ page, request }) => {
  const past = await createEvent(request, { kind: 'Les', date: '2021-01-06', city: 'Haarlem',
    recurrence: { frequency: 'weekly', confirmEveryMonths: 1 } });
  await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
    'publishedAt', ${Date.parse('2021-01-07T10:00Z')}::bigint, 'confirmedFrom', '2021-01-07')` })
    .where(eq(events.key, past.key));
  const path = new URL(past.url).pathname;
  const paused = await card(page, path, path);
  expect([paused.tags['og:description'], paused.tags['og:image:alt']].join(' '))
    .not.toMatch(/volgende les|bevestigd|2021/);
  expect(paused.tags['og:description']).toBe('Haarlem');
  expect(paused.tags['og:image:alt']).toContain('Haarlem');
  await expect(page.getByRole('main')).toContainText('De volgende les is nog niet bevestigd.');
  const dated = `${path}/2021-02-03`;
  const archived = await card(page, dated, dated);
  expect(archived.tags['og:description']).toContain('3 februari 2021 · Haarlem');
  expect(archived.local).not.toBe(paused.local);
});
