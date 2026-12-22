import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { eq, sql } from 'drizzle-orm';
import { db } from '../src/server/db.ts';
import { events } from '../src/server/schema.ts';
import { agenda, byPath } from '../src/server/public-events.ts';
import { agent, createEvent, organisation } from './agent.ts';

async function speaker(request: APIRequestContext, name: string) {
  const response = await agent(request, 'POST', 'speakers', { name });
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

async function checkWidths(page: Page) {
  for (const viewportWidth of [320, 390, 900, 1024, 1440]) {
    await page.setViewportSize({ width: viewportWidth, height: 800 });
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth).toBeLessThanOrEqual(viewportWidth);
  }
}

async function checkOpenChoices(page: Page) {
  const choices = page.getByRole('group');
  await expect(choices).toHaveCount(1);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator('button[popovertarget]:has(+ :popover-open)').evaluate(button => {
      button.scrollIntoView({ block: 'center' });
    });
    // The top layer repositions on the next rendered frame after a resize/scroll.
    await expect(choices).toBeInViewport({ ratio: 1 });
    const box = (await choices.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(19);
    expect(box.x + box.width).toBeLessThanOrEqual(width - 19);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
  }
}

test('immediately readable', async ({ request, page }) => {
  const title = '<em>درس</em>';
  const { id } = await organisation(request, 'Centrum De Bron', {
    description: 'Een huis voor iedereen.',
    address: 'Singel 11', city: 'Leiden',
  });
  const speakerIds = [await speaker(request, 'Zahra'), await speaker(request, 'Ali')];
  const listing = await createEvent(request, {
    title, date: '2099-12-18', startTime: '23:30', endDate: '2099-12-19', endTime: '01:30',
    locationName: 'Centrum De Bron', organiserIds: [id], address: 'Plein 9', city: 'Delft', speakerIds,
    description: 'Neem een schrift mee.\n<script>voorbeeld</script>',
  });
  expect((await agent(request, 'PATCH', `organisations/${id}`, { name: 'Andere naam' })).ok()).toBe(true);
  expect((await agent(request, 'PATCH', `speakers/${speakerIds[0]}`, { name: 'Nieuwe naam' })).ok()).toBe(true);

  const response = await page.goto(listing.url);
  await expect(page).toHaveTitle(title + ' · Majmoo.nl');
  await expect(page.getByRole('navigation', { name: 'Volg Majmoo.nl' })).toHaveCount(0);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://majmoo.nl${new URL(listing.url).pathname}`);
  const legacy = await request.get(`/agenda/${listing.slug}`, { maxRedirects: 0 });
  expect(legacy.headers().location).toBe(new URL(listing.url).pathname);
  for (const value of [id, ...speakerIds, listing.key]) expect(await page.content()).not.toContain(value);
  expect(response?.headers()['cache-control']).toBe('no-store');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText(title);
  await expect(heading).toHaveAttribute('dir', 'auto');
  const main = page.getByRole('main');
  await expect(main).toContainText('Vrijdag 18 december 2099');
  await expect(main).toContainText('Zaterdag 19 december 2099');
  await expect(main).toContainText('23:30');
  await expect(main).toContainText('01:30');
  await expect(main).toContainText(/Zahra.*Ali/s);
  await expect(main).toContainText('Plein 9');
  await expect(main).toContainText('Delft');
  await expect(main).not.toContainText(/Singel 11|Leiden/);
  await expect(main.getByText('Centrum De Bron', { exact: true })).toHaveCount(2);
  await expect(main).toContainText('Een huis voor iedereen.');
  await expect(main).toContainText('<script>voorbeeld</script>');
  await checkWidths(page);
  await page.getByRole('link', { name: /Terug naar de agenda/ }).click();
  const row = page.locator(`a[href="${decodeURI(new URL(listing.url).pathname)}"]`);
  await expect(row).toContainText(title);
  await expect(row).toContainText('Delft');
  await expect(row).toHaveAccessibleName(/Zahra, Ali\W+Delft/);

  const minimal = await createEvent(request, { date: '2099-12-19', kind: 'Les' });
  await page.goto(minimal.url);
  await expect(page.getByRole('main')).toContainText('Zaterdag 19 december 2099');
  await expect(page.locator('time[datetime*="T"]')).toHaveCount(0);
  await expect(main).not.toContainText(/Organisator|Locatie|Spreker/);

  const deletion = await agent(request, 'DELETE', `events/${listing.key}`, { revision: listing.revision });
  expect(deletion.ok()).toBe(true);
  expect((await page.goto(listing.url))?.status()).toBe(404);
  await expect(page.getByText(title)).toHaveCount(0);
  expect((await page.goto(`/agenda/${randomUUID()}`))?.status()).toBe(404);
  await page.goto('/');
  await expect(row).toHaveCount(0);
});

test('compact speakers wrap between teachers and keep every name in the event link', async ({ request, page }) => {
  const names = [
    'Ustadh Fouad Abou Hatim Abkadri', 'Ustadh Thabit Abou Hassaan El Jerari',
    'Ustadh Abulfadl', 'Ustadh Said Aberkan', 'Ustadh Azzedine',
  ];
  const title = `Dawrah ${randomUUID()}`;
  const listing = await createEvent(request, {
    title, date: '2099-12-18', startTime: '14:15', city: 'Amsterdam',
    speakerIds: await Promise.all(names.map(name => speaker(request, name))),
  });
  await page.goto('/?q=Azzedine');
  const row = page.getByRole('link').filter({ hasText: title });
  await expect(row).toHaveAccessibleName(new RegExp(`${names.join(', ')} Amsterdam`));
  const speakers = row.locator('.speakers bdi');
  await expect(speakers).toHaveText(names);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, lines] of [[375, 4], [1440, 2]]) {
    await page.setViewportSize({ width, height: 800 });
    const positions = await speakers.evaluateAll(elements => elements.map(el => {
      const { top, height } = el.getBoundingClientRect();
      return { top, height, lineHeight: parseFloat(getComputedStyle(el).lineHeight) };
    }));
    for (const { height, lineHeight } of positions) expect(height).toBeLessThanOrEqual(lineHeight + 1);
    expect(new Set(positions.map(pos => pos.top)).size).toBe(lines);
  }
  await row.press('Enter');
  await expect(page).toHaveURL(listing.url);
});

test('compact speakers preserve Arabic and long unbroken names in the archive', async ({ request, page }) => {
  const title = `Studiedag ${randomUUID()}`;
  const names = ['Sheikh Yusuf', 'عبد الله', 'Ustadh ' + 'Abc'.repeat(20), 'Sheikha Maryam'];
  await createEvent(request, {
    title, date: '2000-01-01', speakerIds: await Promise.all(names.map(name => speaker(request, name))),
  });
  await page.goto(`/afgelopen?q=${title}`);
  const row = page.getByRole('link').filter({ hasText: title });
  const speakers = row.locator('.speakers bdi');
  await expect(speakers).toHaveText(names);
  await expect(speakers.nth(1)).toHaveCSS('direction', 'rtl');
  await expect(row.locator('.honorific')).toHaveText(['Sheikh', 'Ustadh']);
  await checkWidths(page);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await row.locator('.speakers').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('the homepage organiser is an opt-in that survives unrelated corrections', async ({ request, page }) => {
  const term = randomUUID();
  const host = await organisation(request, 'Masjid Al-Mukaram');
  const partner = await organisation(request, 'Partner');
  const speakerId = await speaker(request, 'Yusuf');
  const listing = await createEvent(request, {
    title: `Conferentie ${term}`, date: '2099-12-28', city: 'Rotterdam',
    speakerIds: [speakerId], organiserIds: [host.id, partner.id],
  });
  const update = (revision: number, changes: object) =>
    agent(request, 'PATCH', `events/${listing.key}`, { revision, changes });
  const lookup = () => agent(request, 'GET', `events?title=${term}`);
  const row = page.getByRole('link', { name: new RegExp(term) });
  const metadata = row.locator(':scope > div > p');

  await page.goto(`/?q=${term}`);
  await expect(metadata).toHaveText(['Yusuf', 'Rotterdam']);
  await expect(row.locator('.speakers')).toHaveText('Yusuf');
  await expect(row).not.toContainText('Masjid Al-Mukaram');
  expect(await (await lookup()).json()).toMatchObject([{ showOrganiser: false }]);

  expect((await update(1, { showOrganiser: true })).status()).toBe(200);
  expect((await update(2, { description: 'Programma volgt.' })).status()).toBe(200);
  expect(await (await lookup()).json()).toMatchObject([{ showOrganiser: true }]);
  await page.reload();
  await expect(metadata).toHaveText(['Yusuf', 'Masjid Al-Mukaram - Rotterdam']);
  await expect(row).not.toContainText('Partner');
  await checkWidths(page);

  expect((await update(3, { showOrganiser: false })).status()).toBe(200);
  await page.reload();
  await expect(metadata).toHaveText(['Yusuf', 'Rotterdam']);
  await expect(row).not.toContainText('Masjid Al-Mukaram');
});

test('an opted-in row handles missing or matching organiser and location', async ({ request, page }) => {
  const term = randomUUID();
  const org = await organisation(request, 'De Horizon');
  const inputs = [
    { title: `Zonder locatie ${term}`, organiserIds: [org.id], recurrence: { frequency: 'weekly', weeks: 2 } },
    { title: `Zelfde locatie ${term}`, organiserIds: [org.id], locationName: 'De Horizon ' },
    { title: `Zonder organisator ${term}`, city: 'Arnhem' },
    { title: `Online ${term}`, organiserIds: [org.id], city: 'Arnhem', online: true, womenInPerson: false, menInPerson: false },
    { title: `Historische bijeenkomst ${term}`, organiserIds: [org.id], city: 'Arnhem', date: '2000-01-01' },
  ];
  for (const input of inputs) {
    const response = await agent(request, 'POST', 'events', {
      key: randomUUID(), kind: 'Lezing', date: '2099-12-28', showOrganiser: true, ...input,
    });
    expect(response.status()).toBe(200);
  }
  await page.goto(`/?q=${term}`);
  await expect(page.locator('.event .speakers')).toHaveCount(0);
  for (const title of ['Zonder locatie', 'Zelfde locatie']) {
    const metadata = page.getByRole('link', { name: new RegExp(title) }).locator(':scope > div > p');
    await expect(metadata).toHaveText('De Horizon');
  }
  await expect(page.getByRole('link', { name: /Zonder organisator/ }).locator('p')).toHaveText('Arnhem');
  await expect(page.getByRole('link', { name: /Online/ }).locator('p')).toHaveText('De Horizon - Online');
  await page.goto(`/afgelopen?q=${term}`);
  await expect(page.getByRole('link', { name: new RegExp(term) }).locator('p')).toHaveText('Arnhem');
});

test('the archive, legacy link and canonical point to the same readable event', async ({ request, page }) => {
  const topic = randomUUID().slice(0, 8);
  const org = await organisation(request, 'Moskee De Horizon');
  const listing = await createEvent(request, {
    title: `Kennis doorgeven ${topic}`, date: '2000-01-01', organiserIds: [org.id],
  });
  const path = `/${org.slug}/kennis-doorgeven-${topic}`;
  const legacy = `/agenda/${listing.slug}`;
  const old = await request.get(legacy, { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers().location).toBe(path);
  await page.goto(`/afgelopen?q=${topic}`);
  const link = page.getByRole('link', { name: new RegExp(topic) });
  await expect(link).toHaveAttribute('href', path);
  await link.click();
  await expect(page).toHaveURL(listing.url);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://majmoo.nl${path}`);
  await expect(page.getByRole('link', { name: 'Terug naar de agenda' })).toHaveAttribute('href', '/afgelopen');
  expect((await request.get(`/anders/kennis-doorgeven-${topic}`)).status()).toBe(404);
  await agent(request, 'DELETE', `events/${listing.key}`, { revision: 1 });
  for (const url of [path, legacy]) expect((await request.get(url, { maxRedirects: 0 })).status()).toBe(404);
});

test('old archive links redirect directly to the filtered archive', async ({ request }) => {
  const old = await request.get('/?periode=afgelopen&q=les&stad=Utrecht', { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers().location).toBe('/afgelopen?q=les&stad=Utrecht');
  const unfiltered = await request.get('/?periode=afgelopen', { maxRedirects: 0 });
  expect(unfiltered.headers().location).toBe('/afgelopen');
});

test('filter by spoken language, city and search together across periods', async ({ request, page }) => {
  const term = randomUUID();
  const data = { date: '2099-01-01', city: 'Rotterdam' };
  const listing = await createEvent(request, { ...data, title: `Gebed ${term}`, spokenLanguages: ['nl', 'ar'],
    speakerIds: [await speaker(request, 'Yusuf Idrissi')] });
  await createEvent(request, { ...data, title: `Arabisch vanaf het begin ${term}`, spokenLanguages: ['nl'] });
  await createEvent(request, { ...data, title: `Onbekende voertaal ${term}` });
  await createEvent(request, { ...data, title: `Andere stad ${term}`, city: 'Leiden', spokenLanguages: ['ar'] });
  await createEvent(request, { ...data, title: `Eerdere lezing ${term}`, date: '2000-01-01', spokenLanguages: ['ar'] });

  await page.goto(`/?q=${term}`);
  const language = page.getByRole('combobox', { name: 'Kies een voertaal' });
  const rows = page.locator('a.event');
  await expect(rows).toHaveCount(4);
  const unknown = rows.filter({ hasText: 'Onbekende voertaal' });
  await expect(unknown).not.toHaveAccessibleName(/Voertaal:/);
  await expect(unknown.locator('svg.lucide-languages')).toHaveCount(0);
  await expect(language.locator('option:checked')).toHaveText('Alle talen');
  await language.selectOption({ label: 'Nederlands' });
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'Arabisch vanaf' })).toContainText('Nederlands');
  await language.selectOption({ label: 'Arabisch' });
  await expect(rows.filter({ hasText: 'Arabisch vanaf' })).toHaveCount(0);
  await expect(rows).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Kies een stad' }).selectOption('Rotterdam');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAccessibleName(/Yusuf Idrissi.*Rotterdam.*Voertalen: Nederlands en Arabisch/);
  await rows.click();
  await expect(page).toHaveURL(listing.url);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Spreker', 'Voertalen', 'Tijd en locatie', 'Deelname']);
  await expect(page.getByText('Nederlands en Arabisch', { exact: true })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'Afgelopen' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Eerdere lezing');
  await expect(language).toHaveValue('ar');
  await expect(page.getByRole('searchbox')).toHaveValue(term);
  await expect(page.getByRole('combobox', { name: 'Kies een stad' })).toHaveValue('Rotterdam');
  await page.getByRole('link', { name: 'Aankomend' }).click();
  await expect(language).toHaveValue('ar');
  await expect(rows).toHaveCount(1);
});

test('language aliases match the same listings and give one filter choice', async ({ request }) => {
  const title = `Voertaal ${randomUUID()}`;
  const one = await createEvent(request, { title, date: '2099-01-01', spokenLanguages: ['tw'] });
  const series = await createEvent(request, { title, date: '2099-01-02', spokenLanguages: ['twi'],
    recurrence: { frequency: 'weekly' } });
  for (const taal of ['tw', 'twi', 'ak']) {
    const result = await agenda(new URLSearchParams({ q: title, taal }), new Date(), false);
    expect(result.items.map(item => item.slug)).toEqual([one.slug, series.slug]);
    expect(result.languages.filter(option => option.name === 'Akan')).toEqual([{ name: 'Akan', code: 'ak' }]);
  }
});

test('a language with no matches remains selected and can be cleared without a city or query', async ({ page }) => {
  const now = new Date();
  const params = new URLSearchParams({ q: randomUUID() });
  const periods = await Promise.all([false, true].map(past => agenda(params, now, past)));
  const used = new Set(periods.flatMap(period => period.languages.map(option => option.code)));
  const candidates = { haw: 'Hawaïaans', eo: 'Esperanto', iu: 'Inuktitut', kl: 'Groenlands', fj: 'Fijisch' };
  const unused = Object.entries(candidates).find(([code]) => !used.has(code));
  if (!unused) throw new Error('No unused test language in this catalog.');
  const [code, name] = unused;
  await page.goto(`/?taal=${code}`);
  const language = page.getByRole('combobox', { name: 'Kies een voertaal' });
  await expect(language.locator('option:checked')).toHaveText(name);
  await expect(page.locator('a.event')).toHaveCount(0);
  await page.getByRole('link', { name: 'Afgelopen' }).click();
  await expect(language).toHaveValue(code);
  await expect(page.locator('a.event')).toHaveCount(0);
  await page.getByRole('link', { name: 'Wis filters' }).click();
  await expect(page).toHaveURL('/afgelopen');
  await expect(language).toHaveValue('');
});

test('a series matches only the next language and each archive date uses its own list', async ({ request, page }) => {
  const title = `Reeks ${randomUUID()}`;
  const item = await createEvent(request, { title, date: '2099-01-01', kind: 'Les', spokenLanguages: ['tr'],
    recurrence: { frequency: 'weekly', exceptions: [
      { date: '2099-01-01', moveTo: '2099-01-02', spokenLanguages: ['ar', 'zgh', 'nl'] },
      { date: '2099-01-08', spokenLanguages: ['ar', 'zgh', 'nl'] },
      { date: '2099-01-15', spokenLanguages: null },
    ] } });
  const query = (taal: string) => new URLSearchParams({ q: title, taal });
  await page.goto(`/?${query('tr')}`);
  const rows = page.locator('a.event');
  await expect(rows).toHaveCount(0);
  await page.goto(`/?${query('zgh')}`);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Arabisch, Standaard Marokkaanse Tamazight en Nederlands');
  await expect(rows).toContainText('Wekelijks');
  await checkWidths(page);
  await rows.click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Voertalen');
  const later = page.locator('.following li');
  await expect(later.nth(0)).not.toContainText(/Voertaal|Voertalen/);
  await expect(later.nth(1)).toContainText('Voertaal: Onbekend');
  await expect(later.nth(2)).toContainText('Voertaal: Turks');
  await checkWidths(page);

  const now = new Date('2099-01-24T12:00Z');
  const archive = async (taal: string) => (await agenda(query(taal), now, true)).items.map(event => event.date);
  expect(await archive('nl')).toEqual(['2099-01-08', '2099-01-02']);
  expect(await archive('tr')).toEqual(['2099-01-22']);
  const dated = await byPath(new URL(item.url).pathname, '2099-01-02', now);
  expect(dated?.event.spokenLanguages).toEqual(['ar', 'zgh', 'nl']);
});

test('browse by period, search and city', async ({ request, page }) => {
  const term = randomUUID();
  const city = `Delft ${term}`;
  const speakerIds = [await speaker(request, `Maryam ${term}`)];
  const longTitle = `De betekenis van ${'geduld'.repeat(20)}`;
  const late = await createEvent(request, {
    title: longTitle, date: '2099-12-18', startTime: '19:30', city, speakerIds,
  });
  const early = await createEvent(request, {
    title: 'Een ochtendles', date: '2099-12-18', startTime: '09:30', city: `${city} Zuid`, speakerIds,
  });
  const later = await createEvent(request, { title: `Volgende ${term}`, date: '2099-12-19', address: 'Park 4' });
  const older = await createEvent(request, { title: 'Eerste les', date: '2000-12-18', speakerIds, city });
  const recent = await createEvent(request, { title: 'Tweede les', date: '2000-12-19', speakerIds, city });

  const response = await page.goto('/');
  expect(response?.headers()['cache-control']).toBe('no-store');
  for (const name of [
    'Majmoo.nl',
    'Volg Majmoo.nl op X',
    'Volg Majmoo.nl op Instagram',
    'Volg het WhatsApp-kanaal van Majmoo.nl',
    'Privacy',
  ]) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name, exact: true })).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Abonneren' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Zoeken' })).toBeFocused();
  await page.keyboard.press('Enter');
  const query = page.getByRole('searchbox');
  await expect(query).toBeFocused();
  await query.fill(term);
  await query.press('Enter');

  const links = page.locator('a.event');
  const urls = () => links.evaluateAll(rows => rows.map(row => (row as HTMLAnchorElement).href));
  await expect(links).toHaveCount(3);
  expect(await urls()).toEqual([early.url, late.url, later.url]);
  await expect(links.last()).toContainText('Park 4');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Vrijdag 18 december 2099', 'Zaterdag 19 december 2099',
  ]);
  await checkWidths(page);
  await query.fill(`MARYAM ${term}`);
  await query.press('Enter');
  await expect(links).toHaveCount(2);
  const select = page.getByRole('combobox', { name: /stad/i });
  await select.selectOption(city);
  await expect(links).toHaveCount(1);
  await expect(links).toContainText(longTitle);
  await checkWidths(page);
  await page.getByRole('link', { name: 'Afgelopen' }).click();
  expect(new URL(page.url()).pathname).toBe('/afgelopen');
  await expect(page).toHaveTitle('Afgelopen · Majmoo.nl');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://majmoo.nl/afgelopen');
  await expect(select).toHaveValue(city);
  await expect(query).toHaveValue(`MARYAM ${term}`);
  expect(await urls()).toEqual([recent.url, older.url]);
  await query.fill(`Niets ${term}`);
  await query.press('Enter');
  await expect(page.getByText('Geen activiteiten gevonden.')).toBeVisible();
  await page.getByRole('link', { name: 'Wis filters' }).click();
  await expect(page).toHaveURL('/afgelopen');
  await expect(select).toHaveValue('');
  await expect(query).toBeHidden();
  await expect(page.getByRole('link', { name: 'Afgelopen', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator(`a[href="${new URL(recent.url).pathname}"]`)).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('livestream links open directly in the advertised order for hybrid and online-only lessons', async ({ request, page }) => {
    const livestreams = [
      { label: 'YouTube', url: 'https://www.youtube.com/watch?v=voorbeeld&t=1' },
      { label: 'Telegram', url: 'https://t.me/voorbeeld' },
      { label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' },
    ];
    const listing = await createEvent(request, { date: '2099-01-01', city: 'Leiden', online: true,
      womenInPerson: true, livestreams });
    await page.goto(listing.url);
    const attendance = page.getByRole('region', { name: 'Deelname' });
    const links = attendance.getByRole('link');
    await expect(links).toHaveText(['YouTube', 'Telegram', 'Mixlr']);
    await links.first().focus();
    for (const [index, link] of livestreams.entries()) {
      if (index) await page.keyboard.press('Tab');
      await expect(links.nth(index)).toBeFocused();
      await expect(links.nth(index)).toHaveAttribute('href', link.url);
    }
    await page.setViewportSize({ width: 320, height: 800 });
    const labels = attendance.locator('dt');
    expect(await labels.evaluateAll(nodes => nodes.every(node =>
      node.clientHeight <= Math.ceil(parseFloat(getComputedStyle(node).lineHeight))))).toBe(true);
    expect(await links.evaluateAll(nodes => nodes.every(a => a.clientHeight >= 44 && a.clientWidth >= 44))).toBe(true);
    const long = { label: 'Uitzending'.repeat(10), url: 'https://example.org/kanaal' };
    const online = await createEvent(request, { date: '2099-01-01', online: true,
      womenInPerson: false, menInPerson: false, livestreams: [long] });
    await page.goto(online.url);
    await expect(page.getByText('Alleen online', { exact: true })).toBeVisible();
    await expect(links).toHaveText([long.label]);
    await expect(links).toHaveAttribute('href', long.url);
    await checkWidths(page);
    const org = await organisation(request, 'De Bron', { socials: livestreams });
    const unknown = await createEvent(request, { date: '2099-01-01', online: true, organiserIds: [org.id] });
    await page.goto(unknown.url);
    await expect(attendance.locator('dd')).toHaveText(['Onbekend', 'Onbekend', 'Ja']);
    await expect(links).toHaveCount(0);
  });

  test('detail actions open the displayed address and save the selected lesson by keyboard', async ({ request, page }) => {
    const listing = await createEvent(request, {
      date: '2099-01-01', startTime: '19:30', endTime: '21:00', description: 'Neem een schrift mee.',
      speakerIds: [await speaker(request, 'Maryam')], address: 'Plein A & B 4', postalCode: '3011 AB', city: 'Rotterdam',
      recurrence: { frequency: 'weekly', exceptions: [
        { date: '2099-01-08', moveTo: '2099-01-09', address: 'Singel 11', postalCode: null, city: 'Leiden', startTime: '20:00' },
      ] },
    });
    await page.goto(listing.url);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Spreker', 'Voertaal', 'Tijd en locatie', 'Beschrijving', 'Deelname', 'Volgende lessen',
    ]);
    const button = (name: RegExp) => page.getByRole('button', { name });
    const link = (name: RegExp) => page.getByRole('link', { name });
    const url = async (name: RegExp) => new URL((await link(name).getAttribute('href'))!, listing.url);
    const google = async () => {
      const action = await url(/Google Agenda/);
      expect(action.origin).toBe(new URL(listing.url).origin);
      const response = await request.get(action.href, { maxRedirects: 0 });
      expect(response.status()).toBe(302);
      expect(response.headers()['cache-control']).toBe('no-store');
      return new URL(response.headers().location);
    };
    const first = button(/Zet in agenda/).first();
    await first.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(link(/Google Agenda/)).toBeFocused();
    expect((await google()).searchParams.get('dates')).toBe('20990101T183000Z/20990101T200000Z');
    expect((await url(/Apple Agenda/)).href).toBe(`${listing.url}/2099-01-01.ics?les=2099-01-01`);
    await checkOpenChoices(page);
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(/Plein A & B 4/)).toBeFocused();
    await page.keyboard.press('Enter');
    const apple = await url(/Apple Maps/);
    const maps = await url(/Google Maps/);
    expect(apple.hostname).toBe('maps.apple.com');
    expect(apple.searchParams.get('q')).toBe('Plein A & B 4, 3011 AB Rotterdam');
    expect(maps.pathname).toBe('/maps/search/');
    expect(maps.searchParams.get('query')).toBe('Plein A & B 4, 3011 AB Rotterdam');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(button(/Zet in agenda.*9 januari 2099/)).toBeFocused();
    await page.keyboard.press('Enter');
    const saved = await google();
    expect(saved.hostname).toBe('calendar.google.com');
    expect(saved.searchParams.get('dates')).toBe('20990109T190000Z/20990109T200000Z');
    expect(saved.searchParams.get('location')).toBe('Singel 11, Leiden');
    expect((await url(/Apple Agenda/)).href).toBe(`${listing.url}/2099-01-09.ics?les=2099-01-08`);
    await checkOpenChoices(page);
    await page.keyboard.press('Escape');
    await button(/Singel 11/).click();
    expect((await url(/Google Maps/)).searchParams.get('query')).toBe('Singel 11, Leiden');
    await checkOpenChoices(page);
  });

  test('detail actions remain in flow when the browser lacks native popovers', async ({ request, page }) => {
    const listing = await createEvent(request, { date: '2099-01-01', address: 'Singel 11', city: 'Leiden',
      recurrence: { frequency: 'weekly' } });
    // Simulate an engine that treats popover as an unknown attribute and pseudo-class.
    await page.route('**/*', async route => {
      if (!['document', 'stylesheet'].includes(route.request().resourceType())) return route.continue();
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(' popover=', ' data-popover=')
        .replaceAll(':popover-open', ':unsupported-popover');
      await route.fulfill({ response, body });
    });
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto(listing.url);
    const main = page.getByRole('main');
    await expect(main.getByRole('button')).toHaveCount(0);
    await expect(main).toContainText('Singel 11, Leiden');
    await expect(main.getByRole('link', { name: /Google Agenda/ })).toHaveCount(4);
    await expect(main.getByRole('link', { name: /Apple Maps/ })).toBeVisible();
    const menus = main.getByRole('group');
    const boxes = await menus.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(boxes).toHaveLength(5);
    for (const [i, box] of boxes.entries()) {
      expect(box.top).toBeGreaterThanOrEqual(boxes[i - 1]?.bottom ?? 0);
      expect(box.right).toBeLessThanOrEqual(320 - 19);
    }
    await checkWidths(page);
  });

  test('detail actions omit empty sections, vague map destinations and past calendar buttons', async ({ request, page }) => {
    const listing = await createEvent(request, { date: '2099-04-04', description: '   ' });
    await page.goto(listing.url);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Voertaal', 'Datum en tijd', 'Deelname']);
    await expect(main.locator('section').first()).toContainText('Onbekend');
    await expect(main.getByRole('button')).toHaveCount(1);
    const past = await createEvent(request, { date: '2000-01-01', city: 'Leiden' });
    await page.goto(past.url);
    await expect(main).toContainText('Leiden');
    await expect(main.getByRole('button')).toHaveCount(0);
    await expect(main.locator('a')).toHaveCount(0);
  });

  test('archive filters and period links keep their destinations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Afgelopen' })).toHaveAttribute('href', '/afgelopen');
    await page.getByRole('link', { name: 'Afgelopen' }).click();
    const term = randomUUID();
    await page.getByRole('searchbox').fill(term);
    await page.getByRole('button', { name: 'Zoeken' }).click();
    expect(new URL(page.url()).pathname).toBe('/afgelopen');
    expect(new URL(page.url()).searchParams.has('periode')).toBe(false);
    await expect(page.getByRole('link', { name: 'Aankomend' })).toHaveAttribute('href', `/?q=${term}`);
    await page.getByRole('link', { name: 'Wis filters' }).click();
    await expect(page).toHaveURL('/afgelopen');
  });

  test('submit language and city filters and follow a listing with the keyboard', async ({ request, page }) => {
    const city = `Utrecht ${randomUUID()}`;
    const title = 'Avondles';
    const listing = await createEvent(request, { title, date: '2099-12-19', city, spokenLanguages: ['nl'] });
    await createEvent(request, { title, date: '2099-12-19', city, spokenLanguages: ['ar'] });
    await page.goto('/');
    await page.getByRole('combobox', { name: 'Kies een stad' }).selectOption(city);
    await expect(page.getByRole('combobox', { name: 'Kies een voertaal' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Kies een voertaal' }).selectOption('nl');
    await page.getByRole('searchbox').fill(title);
    await page.getByRole('button', { name: 'Zoeken' }).click();
    const link = page.getByRole('link', { name: new RegExp(city) });
    await expect(link).toBeVisible();
    expect(new URL(page.url()).searchParams.get('stad')).toBe(city);
    expect(new URL(page.url()).searchParams.get('taal')).toBe('nl');
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(listing.url);
  });
});

test.describe('Dutch lesson times', () => {
  test.use({ timezoneId: 'America/Los_Angeles', javaScriptEnabled: false });
  const onlineOnly = { online: true, womenInPerson: false, menInPerson: false };

  test('avoids a fixed weekday when a fifth regular lesson crosses Dutch midnight', async ({ request, page }) => {
    const title = `Middernacht ${randomUUID()}`;
    await createEvent(request, { ...onlineOnly, title, date: '2099-03-05', startTime: '01:30',
      timeZone: 'Asia/Riyadh', recurrence: { frequency: 'weekly', weeks: 5 } });
    await page.goto(`/?${new URLSearchParams({ q: title })}`);
    await expect(page.locator('.event .repetition')).toHaveText('Wekelijks');
    await page.locator('.event').click();
    await expect(page.locator('.schedule .repetition')).toHaveText('Wekelijks');
    await expect(page.locator('.following li')).toHaveCount(3);
  });

  test('distinguishes both copies of the repeated Dutch hour in the reader and calendar actions', async ({ request, page }) => {
    const item = await createEvent(request, { ...onlineOnly, date: '2099-10-24', startTime: '23:30', endTime: '23:45',
      timeZone: 'Atlantic/Cape_Verde', recurrence: { frequency: 'daily', until: '2099-10-25',
        exceptions: [{ date: '2099-10-25', startTime: '00:30', endTime: '00:45' }] } });
    await page.goto(item.url);
    await expect(page.locator('.schedule')).toContainText(/02:30.*02:45.*zomertijd/s);
    await expect(page.locator('.following li')).toContainText(/02:30.*02:45.*wintertijd/s);
    for (const [season, time] of [['zomertijd', '003000'], ['wintertijd', '013000']]) {
      await page.getByRole('button', { name: new RegExp(`25 oktober 2099.*02:30.*${season}`) }).click();
      const url = await page.getByRole('link', { name: /Apple Agenda/ }).getAttribute('href');
      expect(await (await request.get(url!)).text()).toContain(`DTSTART:20991025T${time}Z`);
      await page.keyboard.press('Escape');
    }
    await checkWidths(page);
  });

  test('does not attribute an all-online start time exception to the clocks changing', async ({ request, page }) => {
    const listing = await createEvent(request, { ...onlineOnly, date: '2099-01-01', startTime: '20:00', timeZone: 'Asia/Riyadh',
      recurrence: { frequency: 'weekly', exceptions: [{ date: '2099-01-08', startTime: '21:00' }] } });
    await page.goto(listing.url);
    await expect(page.locator('.following li .clock')).toHaveText(['19:00 uur', '18:00 uur', '18:00 uur']);
    await expect(page.locator('.following')).not.toContainText(/zomertijd|wintertijd|tijdsverschil/);
  });

  test('converts every Riyadh lesson and explains the Dutch clock change on the detail page', async ({ request, page }) => {
    const title = `Tijd ${randomUUID()}`;
    const item = await createEvent(request, { ...onlineOnly, title, date: '2099-03-19', kind: 'Les',
      startTime: '20:00', endTime: '21:30', timeZone: 'Asia/Riyadh', recurrence: { frequency: 'weekly' } });
    await page.goto(`/?${new URLSearchParams({ q: title })}`);
    const row = page.locator('a.event');
    await expect(row).toContainText(/18:00.*Online.*Wekelijks op donderdag/s);
    await expect(row).not.toContainText('Nederlandse tijd');
    await row.click();
    await expect(page).toHaveURL(item.url);
    await expect(page.locator('.schedule')).toContainText(/18:00\s*–\s*19:30 uur\s*\(Nederlandse tijd\)/);
    await expect(page.getByText('Alleen online', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Volgende lessen (Nederlandse tijd)' })).toBeVisible();
    await expect(page.locator('.following')).toContainText('Door de zomertijd begint de les vanaf 2 april om 19:00 uur.');
    await expect(page.locator('.following li .clock')).toHaveText([
      '18:00 – 19:30 uur', '19:00 – 20:30 uur', '19:00 – 20:30 uur',
    ]);
    await checkWidths(page);
    await page.getByRole('button', { name: /Zet in agenda.*2 april/ }).click();
    const links = page.getByRole('group', { name: /2 april/ }).getByRole('link');
    const redirect = await request.get((await links.first().getAttribute('href'))!, { maxRedirects: 0 });
    expect(new URL(redirect.headers().location).searchParams.get('dates')).toBe('20990402T170000Z/20990402T183000Z');
    expect(await (await request.get((await links.last().getAttribute('href'))!)).text())
      .toContain('DTSTART:20990402T170000Z\r\nDTEND:20990402T183000Z');
  });

  test('keeps shifted days, end dates, weekly labels and archived links consistent', async ({ request, page }) => {
    const title = `Jaarwisseling ${randomUUID()}`;
    const item = await createEvent(request, { ...onlineOnly, title, date: '2099-01-01', timeZone: 'Asia/Riyadh',
      startTime: '01:30', endTime: '03:00', recurrence: { frequency: 'weekly', weeks: 1 } });
    await page.goto(`/?${new URLSearchParams({ q: title })}`);
    await expect(page.locator('.day h2 time')).toHaveAttribute('datetime', '2098-12-31');
    await expect(page.locator('a.event')).toContainText(/23:30.*Wekelijks op woensdag/s);
    await page.locator('a.event').click();
    await expect(page.locator('.schedule')).toContainText(/31 december 2098.*23:30.*1 januari 2099.*01:00/s);
    await expect(page.getByRole('button', { name: /Zet in agenda.*31 december 2098/ })).toBeVisible();
    const params = new URLSearchParams({ q: title });
    const before = new Date('2098-12-31T23:59:59Z');
    const after = new Date('2099-01-01T00:00Z');
    expect((await agenda(params, before, false)).items).toHaveLength(1);
    expect((await agenda(params, after, false)).items).toHaveLength(0);
    const path = new URL(item.url).pathname;
    expect(await byPath(path, '2099-01-01', before)).toBeNull();
    const past = await byPath(path, '2099-01-01', after);
    expect(past?.event.publicPath).toBe(`${path}/2099-01-01`);
    const old = await createEvent(request, { title, date: '2021-01-01', timeZone: 'Asia/Tokyo', startTime: '01:30',
      recurrence: { frequency: 'weekly', weeks: 1 } });
    await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
      'publishedAt', ${Date.parse('2020-12-20T00:00Z')}::bigint)` }).where(eq(events.key, old.key));
    await page.goto(`/afgelopen?${params}`);
    await expect(page.locator('.day h2 time')).toHaveAttribute('datetime', '2020-12-31');
    await page.locator('a.event').click();
    await expect(page).toHaveURL(`${old.url}/2021-01-01`);
    await expect(page.locator('.schedule')).toContainText(/31 december 2020.*17:30/s);
  });

  test('only labels confirmed online-only clocks, including individual exceptions', async ({ request, page }) => {
    const listing = await createEvent(request, { date: '2099-01-01', startTime: '19:00',
      online: true, menInPerson: false, recurrence: { frequency: 'weekly', exceptions: [
        { date: '2099-01-08', womenInPerson: false, startTime: '18:00' },
        { date: '2099-01-15', womenInPerson: true, city: 'Leiden' },
        { date: '2099-01-22', online: false, menInPerson: true },
      ] } });
    await page.goto(listing.url);
    await expect(page.locator('.schedule')).not.toContainText('Nederlandse tijd');
    await expect(page.locator('.following h2')).toHaveText('Volgende lessen');
    const later = page.locator('.following li');
    await expect(later.first()).toContainText(/18:00 uur\s*\(Nederlandse tijd\)/);
    await expect(later.nth(1)).not.toContainText('Nederlandse tijd');
    await expect(later.last()).not.toContainText('Nederlandse tijd');
    await expect(page.locator('.following')).not.toContainText(/zomertijd|wintertijd|tijdsverschil/);
    await checkWidths(page);
    for (const [revision, womenInPerson] of [true, false].entries()) {
      const edited = await agent(request, 'PATCH', `events/${listing.key}`, {
        revision: revision + 1, changes: { womenInPerson },
      });
      expect(edited.ok()).toBe(true);
      await page.reload();
      expect((await page.locator('.schedule').innerText()).includes('(Nederlandse tijd)')).toBe(!womenInPerson);
    }
  });

  test('keeps calendar targets distinct when two source dates land on the same Dutch day', async ({ request, page }) => {
    const item = await createEvent(request, { date: '2099-01-01', startTime: '20:00', timeZone: 'Asia/Tokyo',
      recurrence: { frequency: 'daily', until: '2099-01-02', exceptions: [{ date: '2099-01-02', startTime: '01:00' }] } });
    await page.goto(item.url);
    const actions = page.getByRole('button', { name: /Zet in agenda.*1 januari 2099/ });
    await expect(actions).toHaveCount(2);
    for (const [index, utc] of ['20990101T110000Z', '20990101T160000Z'].entries()) {
      await actions.nth(index).click();
      const url = await page.getByRole('link', { name: /Apple Agenda/ }).getAttribute('href');
      const data = await (await request.get(url!)).text();
      expect(data).toContain(`DTSTART:${utc}`);
      expect(data).toContain(`UID:${item.slug}-2099-01-0${index + 1}@majmoo.nl`);
      await page.keyboard.press('Escape');
    }
  });

  test('names the cancelled clock and the next confirmed clock on the same Dutch day', async ({ request, page }) => {
    const title = `Twee lessen ${randomUUID()}`;
    await createEvent(request, { title, kind: 'Les', date: '2099-01-01', startTime: '20:00', timeZone: 'Asia/Tokyo',
      recurrence: { frequency: 'daily', until: '2099-01-02', exceptions: [
        { date: '2099-01-01', cancelled: true }, { date: '2099-01-02', startTime: '01:00' },
      ] } });
    await page.goto(`/?${new URLSearchParams({ q: title })}`);
    const row = page.locator('a.event');
    await expect(row).toHaveAccessibleName(/12:00.*Geannuleerd.*Volgende les: 1 januari om 17:00 uur/);
    await checkWidths(page);
    await row.click();
    await expect(page.locator('.notice')).toContainText('De les van donderdag 1 januari om 12:00 uur gaat niet door.');
    await expect(page.getByRole('button', { name: /Zet in agenda.*1 januari 2099 om 17:00 uur/ })).toHaveCount(1);
    await expect(page).toHaveTitle(/^Geannuleerd: donderdag 1 januari 2099 om 12:00 uur/);
    for (const key of ['og:title', 'og:description', 'og:image:alt']) {
      await expect(page.locator(`[property="${key}"]`)).toHaveAttribute('content', /^Geannuleerd: .*om 12:00 uur/);
    }
  });

  test('identifies a later cancellation during the repeated Dutch hour', async ({ request, page }) => {
    const item = await createEvent(request, { ...onlineOnly, kind: 'Les', date: '2099-10-24', startTime: '23:30',
      timeZone: 'Atlantic/Cape_Verde', recurrence: { frequency: 'daily', until: '2099-10-25',
        exceptions: [{ date: '2099-10-25', startTime: '00:30' }] } });
    const result = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: {
      recurrence: { exceptions: [{ date: '2099-10-25', cancelled: true }] },
    } });
    expect(result.ok()).toBe(true);
    await page.goto(item.url);
    await expect(page.locator('.notice')).toContainText('De les van zondag 25 oktober om 02:30 uur wintertijd gaat niet door.');
    await expect(page.getByRole('button', { name: /Zet in agenda.*02:30 uur zomertijd/ })).toHaveCount(1);
    await expect(page).not.toHaveTitle(/Geannuleerd/);
  });

  test('keeps the affected kind on a later notice when the series changes', async ({ request, page }) => {
    const item = await createEvent(request, { kind: 'Lezing', date: '2099-01-01',
      recurrence: { frequency: 'weekly', exceptions: [{ date: '2099-01-08', cancelled: true }] } });
    expect((await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { kind: 'Les' } })).ok()).toBe(true);
    await page.goto(item.url);
    await expect(page.locator('.notice')).toContainText('De lezing van donderdag 8 januari gaat niet door.');
  });

  test('explains a Dutch clock rollback inside a lesson instead of an apparent negative duration', async ({ request, page }) => {
    const listing = await createEvent(request, { ...onlineOnly, date: '2099-10-25', startTime: '00:45', endTime: '01:15',
      timeZone: 'UTC', recurrence: { frequency: 'weekly' } });
    await page.goto(listing.url);
    await expect(page.locator('.schedule')).toContainText(/02:45.*zomertijd.*02:15.*wintertijd/s);
    await expect(page.locator('.following')).toContainText('Door de wintertijd begint de les vanaf 1 november om 01:45 uur.');
    await checkWidths(page);
  });

  test('does not imply a clock for date-only reminders and translates an end-only time', async ({ request, page }) => {
    const item = await createEvent(request, { ...onlineOnly, date: '2099-01-01', timeZone: 'Asia/Tokyo' });
    await page.goto(item.url);
    await expect(page.locator('.schedule')).toContainText('1 januari 2099');
    await expect(page.locator('.schedule')).not.toContainText('Nederlandse tijd');
    const edit = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { endTime: '03:00' } });
    expect(edit.ok()).toBe(true);
    await page.reload();
    await expect(page.locator('.schedule')).toContainText(/31 december 2098.*Tot 19:00 uur\s*\(Nederlandse tijd\)/s);
    const file = await (await request.get(`${item.url}/2099-01-01.ics`)).text();
    expect(file).toContain('DTSTART;VALUE=DATE:20981231');
    expect(file).toContain('Tot 19:00 uur');
  });
});

test('moves an overnight listing to past exactly at its Amsterdam expiry', async ({ request }) => {
  const title = `Nachtsessie ${randomUUID()}`;
  const { slug } = await createEvent(request, {
    title, date: '2026-12-18', startTime: '23:30', endDate: '2026-12-19', endTime: '01:30',
  });
  const matches = async (now: Date, past: boolean) => {
    const { items } = await agenda(new URLSearchParams({ q: title }), now, past);
    return items.map(item => item.slug);
  };
  const before = new Date('2026-12-19T00:29:59.999Z');
  const at = new Date('2026-12-19T00:30:00Z');
  expect(await matches(before, false)).toEqual([slug]);
  expect(await matches(before, true)).toEqual([]);
  expect(await matches(at, false)).toEqual([]);
  expect(await matches(at, true)).toEqual([slug]);
});

test('literal city search keeps simultaneous listings in stable slug order', async ({ request }) => {
  const term = randomUUID();
  const city = `Dorp_100% ${term}`;
  const data = { date: '2026-03-29', city };
  const a = await createEvent(request, data);
  const b = await createEvent(request, data);
  await createEvent(request, { ...data, city: `Dorp 100 ${term}` });
  const params = new URLSearchParams({ q: city.toLowerCase() });
  const before = await agenda(params, new Date('2026-03-29T21:59:59.999Z'), false);
  expect(before.items.map(item => item.slug)).toEqual([a.slug, b.slug].sort());
  expect(before.cities.filter(name => name === city)).toEqual([city]);
  const after = await agenda(params, new Date('2026-03-29T22:00:00Z'), true);
  expect(after.items.map(item => item.slug)).toEqual([a.slug, b.slug].sort().reverse());
});

test('a location without a city and an overnight end without a start remain readable', async ({ request, page }) => {
  const title = `Nachtles ${randomUUID()}`;
  const { url } = await createEvent(request, {
    title, date: '2099-12-18', locationName: 'De Horizon', endDate: '2099-12-19', endTime: '01:30',
  });
  await page.goto(`/?${new URLSearchParams({ q: title })}`);
  const link = page.locator(`a[href="${new URL(url).pathname}"]`);
  await expect(link).toContainText('De Horizon');
  await expect(link).toHaveAccessibleName(/Tot 19 dec.*01:30/);
  await link.click();
  await expect(page.locator('time[datetime*="T"]')).toHaveCount(1);
  await expect(page.locator('time[datetime*="T"]')).toHaveAttribute('datetime', '2099-12-19T01:30');
});

test('event city is independent of every organisation address', async ({ request, page }) => {
  const title = `Les ${randomUUID()}`;
  const a = await organisation(request, 'Huis van Kennis', { address: 'Laan 8', city: 'Breda' });
  const b = await organisation(request, `Dar ${'العلم'.repeat(22)}`, { description: 'Medeverantwoordelijk' });
  const listing = await createEvent(request, { title, date: '2099-01-01', organiserIds: [a.id, b.id],
    locationName: 'Congrescentrum', address: 'Voorbeeldstraat 12', postalCode: '3011 AB', city: 'Rotterdam' });
  await agent(request, 'PATCH', `organisations/${b.id}`, { city: 'Utrecht' });
  await page.goto(`/?${new URLSearchParams({ q: title, stad: 'Rotterdam' })}`);
  const rows = page.locator('a.event');
  await expect(rows).toHaveCount(1);
  await rows.click();
  await expect(page).toHaveURL(listing.url);
  const main = page.getByRole('main');
  await expect(main).toContainText('Voorbeeldstraat 12, 3011 AB Rotterdam');
  await expect(main).toContainText(/Organisatoren.*Huis van Kennis.*Dar.*Medeverantwoordelijk/s);
  await expect(main).not.toContainText(/Laan 8|Breda|Utrecht/);
  await checkWidths(page);
  for (const fields of [{ postalCode: '1011 AB' }, {}]) {
    const item = await createEvent(request, { organiserIds: [a.id, b.id], ...fields });
    await page.goto(item.url);
    await expect(main).not.toContainText(/Laan 8|Breda|Utrecht/);
    if ('postalCode' in fields) await expect(main).toContainText('1011 AB');
  }
});

test('attendance stays visible with three unknown answers, then shows each confirmed option', async ({ request, page }) => {
  const listing = await createEvent(request, { kind: 'Les', city: 'Leiden', date: '2099-01-01' });
  await page.goto(listing.url);
  const attendance = page.getByRole('region', { name: 'Deelname' });
  await expect(attendance.locator('dt')).toHaveText(['Vrouwen op locatie', 'Mannen op locatie', 'Online te volgen']);
  const answers = attendance.locator('dd');
  await expect(answers).toHaveText(['Onbekend', 'Onbekend', 'Onbekend']);
  await expect(answers.locator('svg.lucide-circle-question-mark[aria-hidden=true]')).toHaveCount(3);
  await checkWidths(page);
  const update = await agent(request, 'PATCH', `events/${listing.key}`, {
    revision: 1, changes: { womenInPerson: true, menInPerson: false, city: null },
  });
  expect(update.status()).toBe(200);
  await page.reload();
  await expect(answers).toHaveText(['Ja', 'Nee', 'Onbekend']);
  await expect(answers.locator('svg[aria-hidden=true]')).toHaveCount(3);
  await checkWidths(page);
});

test('later livestreams only show differences, even when only the URL changes', async ({ request, page }) => {
  const channel = { label: 'YouTube', url: 'https://www.youtube.com/@voorbeeld/live' };
  const special = { ...channel, url: 'https://www.youtube.com/watch?v=les2' };
  const item = await createEvent(request, { date: '2099-01-01', timeZone: 'Asia/Tokyo', startTime: '01:00',
    online: true, livestreams: [channel],
    recurrence: { frequency: 'weekly', exceptions: [
      { date: '2099-01-08', livestreams: [special], menInPerson: true },
      { date: '2099-01-15', livestreams: [] },
    ] } });
  await page.goto(item.url);
  await expect(page.getByRole('region', { name: 'Deelname' }).getByRole('link')).toHaveAttribute('href', channel.url);
  const later = page.locator('.following li');
  await expect(later.nth(0).locator('dt')).toHaveText(['Mannen op locatie', 'Online te volgen']);
  await expect(later.nth(0).getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', special.url);
  await expect(page.getByRole('link', { name: /^YouTube/ })).toHaveCount(2);
  await expect(page.getByRole('link', { name: /YouTube.*31 december 2098/ })).toHaveAttribute('href', channel.url);
  await expect(page.getByRole('link', { name: /YouTube.*7 januari 2099/ })).toHaveAttribute('href', special.url);
  await expect(later.getByText('Link nog niet bekend')).toHaveCount(1);
  await expect(later.nth(1)).toContainText(/Online te volgen.*Ja.*Link nog niet bekend/s);
  await expect(later.nth(2).locator('dl')).toHaveCount(0);
  const aligned = () => page.locator('dt').evaluateAll(labels => labels.every(label =>
    Math.abs(label.getBoundingClientRect().top - label.nextElementSibling!.getBoundingClientRect().top) < 2));
  expect(await aligned()).toBe(true);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await aligned()).toBe(true);
  await checkWidths(page);
  const edited = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1,
    changes: { recurrence: { exceptions: [{ date: '2099-01-22', online: false }] } } });
  expect(edited.status()).toBe(200);
  await page.reload();
  await expect(later.nth(2).locator('dd')).toHaveText(['Nee']);
  await expect(later.nth(2).locator('dl a')).toHaveCount(0);
});

test('archived livestream corrections stay on the moved date of a finished series', async ({ request, page }) => {
  const title = `Opname ${randomUUID()}`;
  const channel = { label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' };
  const item = await createEvent(request, { title, date: '2021-01-06', city: 'Utrecht', online: true,
    livestreams: [channel], recurrence: { frequency: 'weekly', weeks: 2 } });
  const lessonDate = '2021-01-07';
  await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
    'publishedAt', ${Date.parse('2021-01-01T10:00Z')}::bigint,
    'rule', '{"frequency":"weekly","weeks":2,"exceptions":[{"date":"2021-01-06","moveTo":"2021-01-07","city":"Leiden"}]}'::jsonb)` })
    .where(eq(events.key, item.key));
  const replacement = { label: 'Telegram', url: 'https://t.me/voorbeeld/42' };
  const response = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1,
    changes: { lessonDate, livestreams: [replacement] } });
  expect(response.status()).toBe(200);
  const lookup = await agent(request, 'GET', `events?${new URLSearchParams({ title, date: lessonDate })}`);
  expect(await lookup.json()).toMatchObject([{ seriesStatus: 'ended', livestreams: [channel], lessonLivestreams: [replacement] }]);
  await page.goto(`${item.url}/${lessonDate}`);
  const streams = page.getByRole('region', { name: 'Deelname' }).getByRole('link');
  await expect(streams).toHaveAttribute('href', replacement.url);
  await expect(page.getByRole('main')).toContainText('Leiden');
  await page.goto(`${item.url}/2021-01-13`);
  await expect(streams).toHaveAttribute('href', channel.url);
  await page.goto(item.url);
  await expect(page.getByRole('main')).toContainText('Deze lessenreeks is afgelopen.');
  await expect(page.getByRole('link', { name: /Telegram|Mixlr/ })).toHaveCount(0);
});

test('series appears once, with its actual city and three subsequent lessons', async ({ request, page }) => {
  const title = `Reeks ${randomUUID()}`;
  const listing = await createEvent(request, { title, kind: 'Les', date: '2099-01-01', startTime: '20:00', city: 'Utrecht',
    womenInPerson: false, menInPerson: true, online: true,
    recurrence: { frequency: 'weekly', exceptions: [
      { date: '2099-01-01', city: 'Leiden', startTime: '18:30', online: null },
      { date: '2099-01-08', cancelled: true },
      { date: '2099-01-15', moveTo: '2099-01-16', startTime: '17:00', city: 'Breda', womenInPerson: true, online: null },
      { date: '2099-01-29', online: null },
    ] } });
  await page.goto(`/?${new URLSearchParams({ q: title, stad: 'Utrecht' })}`);
  const rows = page.locator('a.event');
  await expect(rows).toHaveCount(0);
  await page.goto(`/?${new URLSearchParams({ q: title, stad: 'Leiden' })}`);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(/18:30.*Leiden.*Wekelijks op donderdag/s);
  await rows.click();
  await expect(page).toHaveURL(listing.url);
  await expect(page.getByRole('region', { name: 'Deelname' }).locator('dd')).toHaveText(['Nee', 'Ja', 'Onbekend']);
  const later = page.locator('section').filter({ hasText: 'Volgende lessen' });
  await expect(later.locator('li')).toHaveCount(3);
  await expect(later).toContainText(/16 januari.*17:00.*Breda.*22 januari.*Utrecht.*29 januari/s);
  await expect(later.locator('dt')).toHaveText(['Vrouwen op locatie', 'Online te volgen']);
  await expect(later.locator('dd')).toHaveText(['Ja', 'Ja']);
  await expect(later.locator('li').last().locator('dl')).toHaveCount(0);
  await expect(page.getByText('De les van donderdag 8 januari gaat niet door.')).toBeVisible();
  await expect(page.locator('article')).toContainText(/Geannuleerd.*8 januari.*Volgende lessen/s);
  await checkWidths(page);
  expect((await request.get(`${listing.url}/2099-01-16`)).status()).toBe(404);
  const after = await agenda(new URLSearchParams({ q: title }), new Date('2099-01-01T23:00Z'), false);
  expect(after.items.map(item => item.date)).toEqual(['2099-01-08']);
  const end = new Date('2099-01-08T23:00Z');
  const path = new URL(listing.url).pathname;
  expect((await byPath(path, undefined, end))?.event.date).toBe('2099-01-16');
  expect(await byPath(path, '2099-01-08', end)).toBeNull();
  expect((await byPath(path, '2099-01-01', end))?.event.date).toBe('2099-01-01');
  expect((await agenda(new URLSearchParams({ q: title }), end, true)).items.map(item => item.date)).toEqual(['2099-01-01']);
});

test('cancelled date stays in place after a move, with three usable later lessons', async ({ request, page }) => {
  const title = `دروس في اللغة العربية للمبتدئين والمتقدمين ${randomUUID()}`;
  const first = '2099-01-01';
  const item = await createEvent(request, { title, kind: 'Les', date: first, startTime: '19:30', endTime: '21:00',
    speakerIds: [await speaker(request, 'Sheikh Yusuf')],
    description: 'Kom allemaal naar de les!', address: 'Singel 11', city: 'Utrecht', spokenLanguages: ['nl'],
    online: true, womenInPerson: true, menInPerson: true,
    livestreams: [{ label: 'YouTube', url: 'https://www.youtube.com/@voorbeeld/live' }],
    recurrence: { frequency: 'weekly', exceptions: [
      { date: first, moveTo: '2099-01-02', startTime: '18:30', city: 'Delft', spokenLanguages: ['ar'],
        livestreams: [{ label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' }] },
      { date: '2099-01-15', cancelled: true }, { date: '2099-01-29', menInPerson: false },
    ] } });
  const patch = (revision: number, change: object) => agent(request, 'PATCH', `events/${item.key}`,
    { revision, changes: { recurrence: { exceptions: [{ date: first, ...change }] } } });
  expect((await patch(1, { cancelled: true })).status()).toBe(200);
  const filter = new URLSearchParams({ q: title, stad: 'Delft', taal: 'ar' });
  const end = new Date('2099-01-02T20:00Z');
  const before = await agenda(filter, new Date(+end - 1), false);
  expect(before.items.map(item => item.date)).toEqual(['2099-01-02']);
  expect(before.cities).toContain('Delft');
  expect((await agenda(filter, end, false)).items).toHaveLength(0);
  expect((await agenda(new URLSearchParams({ q: title, taal: 'nl' }), new Date(), false)).items).toHaveLength(0);
  await page.goto(`/?${filter}`);
  const row = page.locator('a.event');
  await expect(row).toHaveAccessibleName(/18:30.*Geannuleerd.*Delft.*Arabisch.*Volgende les: 8 januari/);
  await expect(row.locator('.speakers')).toHaveCSS('color', 'rgb(144, 150, 142)');
  await expect(row.locator('.honorific')).toHaveCSS('color', 'rgb(144, 150, 142)');
  const label = row.getByText('Geannuleerd', { exact: true });
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(label).toHaveCSS('border-top-color', 'rgb(186, 129, 125)');
  await expect(label).toHaveCSS('white-space', 'nowrap');
  await page.setViewportSize({ width: 320, height: 800 });
  await expect(label).toHaveCSS('font-size', '12px');
  await expect(row.locator('time').first()).toHaveCSS('text-decoration-line', 'line-through');
  await checkWidths(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(item.url);
  const main = page.getByRole('main');
  await expect(main).toContainText(/Geannuleerd.*De les van vrijdag 2 januari gaat niet door\./s);
  await expect(main).toContainText(/Oorspronkelijke datum en tijd.*18:30.*21:00.*Delft/s);
  await expect(main.locator('time.clock').first()).toHaveCSS('text-decoration-line', 'line-through');
  await expect(main).not.toContainText(/Kom allemaal|Mixlr/);
  await expect(main).toContainText(/Geannuleerd.*15 januari.*Volgende lessen/s);
  await expect(main.getByRole('button', { name: /Zet in agenda/ })).toHaveCount(3);
  const later = page.locator('.following li');
  await expect(later.first()).toContainText(/8 januari.*Singel 11.*Utrecht.*Nederlands/s);
  const firstAction = later.first().getByRole('button', { name: /Zet in agenda.*8 januari/ });
  await firstAction.press('Enter');
  await expect(later.first().getByRole('link', { name: /Apple Agenda/ })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(firstAction).toBeFocused();
  await expect(later.first().locator('dt')).toHaveText(['Vrouwen op locatie', 'Mannen op locatie', 'Online te volgen']);
  await expect(main.getByRole('link', { name: /YouTube/ })).toHaveAccessibleName(/8 januari 2099/);
  await expect(later.nth(1).locator('dl')).toHaveCount(0);
  await expect(later.last().locator('dd')).toHaveText(['Nee']);
  await checkWidths(page);
  for (const suffix of ['', '&agenda=google']) {
    const stale = `${item.url}/2099-01-02.ics?les=${first}${suffix}`;
    expect((await request.get(stale, { maxRedirects: 0 })).status()).toBe(404);
    const valid = `${item.url}/2099-01-08.ics?les=2099-01-08${suffix}`;
    expect((await request.get(valid, { maxRedirects: 0 })).status()).toBe(suffix ? 302 : 200);
  }
  expect((await patch(2, { reset: true })).status()).toBe(200);
  await page.reload();
  await expect(main).not.toContainText('2 januari gaat niet door');
  await expect(main.getByRole('button', { name: /Zet in agenda.*1 januari/ })).toBeVisible();
});

test('one-off notice retains aliases and original time until expiry, with no actions', async ({ request, page }) => {
  const title = `Wat kunnen we leren van de verhalen van de profeten? ${randomUUID()}`;
  const a = await organisation(request, 'De Bron');
  const b = await organisation(request, 'Partner');
  // The archive expands every open series up to the test date. Keep the horizon short.
  const year = new Date().getUTCFullYear() + 1;
  const date = `${year}-01-01`;
  const endDate = `${year}-01-02`;
  const weekday = new Date(date).toLocaleDateString('nl-NL', { weekday: 'long', timeZone: 'UTC' });
  const item = await createEvent(request, { title, date, startTime: '22:30', endTime: '01:15',
    endDate, address: 'Singel 13', city: 'Delft', organiserIds: [a.id, b.id], spokenLanguages: ['nl'] });
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 1, cancelled: true })).status()).toBe(200);
  const filter = new URLSearchParams({ q: title, stad: 'Delft', taal: 'nl' });
  const end = new Date(`${endDate}T00:15Z`);
  expect((await agenda(filter, new Date(+end - 1), false)).items).toHaveLength(1);
  for (const past of [false, true]) expect((await agenda(filter, end, past)).items).toHaveLength(0);
  const legacy = await request.get(`/agenda/${item.slug}`, { maxRedirects: 0 });
  expect(legacy.headers().location).toBe(new URL(item.url).pathname);
  await page.goto(`/?${filter}`);
  await expect(page.locator('.event')).toHaveAccessibleName(/Geannuleerd.*Delft/);
  await expect(page.locator('.event')).not.toContainText('Volgende les');
  await checkWidths(page);
  for (const link of item.urls) {
    expect(await byPath(new URL(link).pathname, undefined, end)).toBeNull();
    expect((await page.goto(link))?.status()).toBe(200);
    await expect(page.locator('main')).toContainText(`De lezing van ${weekday} 1 januari gaat niet door.`);
    await expect(page.locator('main')).not.toContainText(/Singel|Deelname|Volgende lessen/);
    await expect(page.locator('main button')).toHaveCount(0);
    for (const suffix of ['', '?agenda=google']) {
      expect((await request.get(`${link}/${date}.ics${suffix}`, { maxRedirects: 0 })).status()).toBe(404);
    }
  }
  await checkWidths(page);
});

test('whole series expires once at the next confirmed slot and never rolls forward', async ({ request, page }) => {
  const title = `Lessenreeks ${randomUUID()}`;
  const item = await createEvent(request, { title, kind: 'Les', date: '2099-01-01',
    recurrence: { frequency: 'weekly', exceptions: [{ date: '2099-01-01', cancelled: true }] } });
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 1, cancelled: true })).status()).toBe(200);
  const filter = new URLSearchParams({ q: title });
  const path = new URL(item.url).pathname;
  const end = new Date('2099-01-08T23:00Z');
  expect((await agenda(filter, new Date(+end - 1), false)).items.map(item => item.date)).toEqual(['2099-01-08']);
  expect((await agenda(filter, end, false)).items).toHaveLength(0);
  expect(await byPath(path, undefined, end)).toBeNull();
  expect(await byPath(path, '2099-01-08', end)).toBeNull();
  await page.goto(`/?${filter}`);
  const row = page.locator('.event');
  await expect(row).toContainText('Geannuleerd');
  await expect(row).not.toContainText('Volgende les');
  await expect(row.locator('time')).toHaveCount(0);
  await row.click();
  await expect(page.locator('article')).toContainText(/Geannuleerd.*De resterende lessen gaan niet door.*8 januari/s);
  await expect(page.locator('article')).not.toContainText(/Volgende lessen|Deelname|00:00/);
  expect((await request.get(`${item.url}/2099-01-08.ics?les=2099-01-08`)).status()).toBe(404);
  const ended = await createEvent(request, { date: '2099-01-01', recurrence: {
    frequency: 'weekly', weeks: 1, exceptions: [{ date: '2099-01-01', cancelled: true }],
  } });
  expect((await agent(request, 'DELETE', `events/${ended.key}`, { revision: 1, cancelled: true })).status()).toBe(200);
  expect((await request.get(ended.url)).status()).toBe(404);
});

test('a final cancellation stays on its new and former paths until silent withdrawal', async ({ request, page }) => {
  const item = await createEvent(request, { kind: 'Les', date: '2099-01-01', recurrence: {
    frequency: 'weekly', weeks: 2, exceptions: [{ date: '2099-01-08', cancelled: true }],
  } });
  const org = await organisation(request, 'De Bron');
  const updated = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { organiserIds: [org.id] } });
  const { url } = await updated.json();
  const redirect = await request.get(item.url, { maxRedirects: 0 });
  expect(redirect.headers().location).toBe(new URL(url).pathname);
  await page.goto(item.url);
  await expect(page.locator('article')).toContainText('De les van donderdag 8 januari gaat niet door.');
  await expect(page.locator('article')).not.toContainText('Volgende lessen');
  const path = new URL(url).pathname;
  expect((await byPath(path, undefined, new Date('2099-01-02T10:00Z')))?.event).toMatchObject({
    date: '2099-01-08', cancellation: 'date', following: undefined,
  });
  expect((await byPath(path, undefined, new Date('2099-01-09T10:00Z')))?.event.message).toBe('Deze lessenreeks is afgelopen.');
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 2 })).status()).toBe(200);
  for (const link of [item.url, url]) expect((await request.get(link, { maxRedirects: 0 })).status()).toBe(404);
});

test('stale calendar actions cannot select a replacement on the same day', async ({ request, page }) => {
  const a = await organisation(request, 'De Bron');
  const b = await organisation(request, 'De Tuin');
  const item = await createEvent(request, { date: '2099-01-01', startTime: '20:00', city: 'Delft',
    organiserIds: [a.id, b.id], recurrence: { frequency: 'weekly' } });
  const actions = async () => {
    await page.goto(item.urls[1]);
    await page.getByRole('button', { name: /Zet in agenda.*8 januari 2099/ }).click();
    return page.getByRole('group', { name: /8 januari/ }).getByRole('link')
      .evaluateAll(links => links.map(link => (link as HTMLAnchorElement).href));
  };
  const before = await actions();
  expect(before).toHaveLength(2);
  const edit = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { recurrence: { exceptions: [
    { date: '2099-01-08', cancelled: true },
    { date: '2099-01-15', moveTo: '2099-01-08', startTime: '17:00', city: 'Leiden' },
  ] } } });
  expect(edit.ok()).toBe(true);
  for (const base of item.urls) {
    for (const stale of before) {
      expect(stale.startsWith(item.url + '/')).toBe(true);
      const response = await request.get(base + stale.slice(item.url.length), { maxRedirects: 0 });
      expect(response.status()).toBe(404);
    }
  }
  const [google, download] = await actions();
  const redirect = await request.get(google, { maxRedirects: 0 });
  expect(new URL(redirect.headers().location).searchParams.get('location')).toBe('Leiden');
  expect(await (await request.get(download)).text()).toContain('LOCATION:Leiden');
});

test('calendar downloads one moved lesson through either organiser, never a cancelled or withdrawn date', async ({ request }) => {
  const a = await organisation(request, 'De Bron');
  const b = await organisation(request, 'De Tuin');
  const item = await createEvent(request, { date: '2099-01-01', startTime: '20:00', city: 'Utrecht',
    organiserIds: [a.id, b.id], recurrence: { frequency: 'weekly', exceptions: [
      { date: '2099-01-08', cancelled: true },
      { date: '2099-01-15', moveTo: '2099-01-16', startTime: '17:00', city: 'Breda' },
    ] } });
  const path = '/2099-01-16.ics?les=2099-01-15';
  for (const url of item.urls) {
    const response = await request.get(url + path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/calendar');
    expect(response.headers()['cache-control']).toBe('no-store');
    expect(response.headers()['content-disposition']).toContain('2099-01-16.ics');
    const file = (await response.text()).replaceAll('\r\n ', '');
    expect(file).toContain(`UID:${item.slug}-2099-01-15@majmoo.nl`);
    expect(file).toContain(`URL:https://majmoo.nl${new URL(item.url).pathname}`);
    expect(file).toContain('DTSTART:20990116T160000Z');
    expect(file).toContain('LOCATION:Breda');
    expect(file).not.toContain('Utrecht');
    expect(file).not.toContain('RRULE');
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  }
  for (const date of ['2099-01-08', '2099-01-15', '2099-02-05', 'invalid']) {
    expect((await request.get(`${item.url}/${date}.ics?les=${date}`)).status()).toBe(404);
  }
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 1 })).ok()).toBe(true);
  expect((await request.get(item.url + path)).status()).toBe(404);
});

test('calendar download never substitutes the new date after a correction or exports a past lesson', async ({ request }) => {
  const item = await createEvent(request, { date: '2099-01-01', title: `درس ${randomUUID()}` });
  const url = `${item.url}/2099-01-01.ics`;
  expect(await (await request.get(url)).text()).toContain('DTSTART;VALUE=DATE:20990101');
  const edit = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { date: '2000-01-01' } });
  expect(edit.ok()).toBe(true);
  expect((await request.get(url)).status()).toBe(404);
  expect((await request.get(`${item.url}/2000-01-01.ics`)).status()).toBe(404);
});

test('organisation socials stay with the right co-organiser until explicitly refreshed', async ({ request, page }) => {
  const original = 'https://www.instagram.com/bron/';
  const a = await organisation(request, 'De Bron', { socials: [{ label: 'Instagram', url: original }] });
  const b = await organisation(request, 'De Tuin', { socials: [{ label: 'Instagram', url: 'https://www.instagram.com/tuin/' }] });
  const organiserIds = [a.id, b.id];
  const item = await createEvent(request, { date: '2099-12-12', organiserIds });
  expect((await agent(request, 'PATCH', `organisations/${a.id}`, { socials: [] })).ok()).toBe(true);
  const first = page.getByRole('link', { name: 'Instagram van De Bron' });
  const second = page.getByRole('link', { name: 'Instagram van De Tuin' });
  for (const url of item.urls) {
    await page.goto(url);
    await expect(first).toHaveAttribute('href', original);
    await expect(second).toHaveAttribute('href', 'https://www.instagram.com/tuin/');
  }
  const edit = await agent(request, 'PATCH', `events/${item.key}`, { revision: 1, changes: { organiserIds } });
  expect(edit.ok()).toBe(true);
  await page.reload();
  await expect(first).toHaveCount(0);
  await expect(second).toBeVisible();
});

test('a paused series retains dated archive links, unknown languages and organisation socials through a change of organiser', async ({ request, page }) => {
  const title = `Cursus ${randomUUID()}`;
  const a = await organisation(request, 'De oude naam', {
    socials: [{ label: 'YouTube', url: 'https://www.youtube.com/@oud' }],
  });
  const b = await organisation(request, 'Medeorganisator');
  const item = await createEvent(request, { title, kind: 'Les', date: '2021-01-06', city: 'Haarlem',
    womenInPerson: true, online: false,
    organiserIds: [a.id, b.id], recurrence: { frequency: 'weekly', confirmEveryMonths: 1 } });
  // Simulate an existing publication with no intervening reads or background jobs.
  await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
    'publishedAt', ${Date.parse('2021-01-07T10:00Z')}::bigint, 'confirmedFrom', '2021-01-07')` })
    .where(eq(events.key, item.key));
  const pending = await agent(request, 'GET', 'events?seriesStatus=awaiting_confirmation');
  expect(await pending.json()).toContainEqual(expect.objectContaining({ key: item.key, nextDate: null }));
  await page.goto(item.url);
  await expect(page.getByRole('main')).toContainText('De volgende les is nog niet bevestigd.');
  await expect(page.getByRole('heading', { name: /Voertaal/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Zet in agenda/ })).toHaveCount(0);
  const attendance = page.getByRole('region', { name: 'Deelname' });
  await expect(attendance).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText('Haarlem');
  await page.goto(`/afgelopen?${new URLSearchParams({ q: title, stad: 'Haarlem' })}`);
  const rows = page.locator('a.event');
  await expect(rows).toHaveCount(4);
  await rows.first().click();
  const date = '2021-02-03';
  await expect(page).toHaveURL(`${item.url}/${date}`);
  await expect(page.getByRole('button', { name: /Zet in agenda/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Terug naar de agenda' })).toHaveAttribute('href', '/afgelopen');
  for (const invalid of ['2021-01-06', '2021-02-10', '2021-02-30', 'onbekend']) {
    expect((await request.get(`${item.url}/${invalid}`)).status()).toBe(404);
  }
  const path = `events/${item.key}`;
  const correction = await agent(request, 'PATCH', path, {
    revision: 1, changes: { organiserIds: [b.id], city: 'Gouda', title: 'Nieuwe reeks', confirm: true,
      womenInPerson: null, menInPerson: false, online: true, spokenLanguages: ['en'] },
  });
  expect(correction.status()).toBe(200);
  const old = await request.get(`${item.url}/${date}`, { maxRedirects: 0 });
  expect(old.status()).toBe(302);
  const current = new URL(item.urls[1]).pathname;
  expect(old.headers().location).toBe(`${current}/${date}`);
  await page.reload();
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://majmoo.nl${current}/${date}`);
  await expect(page.getByRole('main')).toContainText(/Cursus.*Haarlem.*De oude naam/s);
  await expect(page.locator('section').first()).toContainText(/Voertaal.*Onbekend/s);
  const channel = page.getByRole('link', { name: /YouTube/ });
  await expect(channel).toHaveAttribute('href', 'https://www.youtube.com/@oud');
  await expect(attendance.locator('dd')).toHaveText(['Ja', 'Onbekend', 'Nee']);
  await page.goto(item.urls[1]);
  await expect(channel).toHaveCount(0);
  await expect(page.getByRole('main')).toContainText(/Nieuwe reeks.*Gouda/s);
  await expect(page.locator('section').first()).toContainText(/Voertaal.*Engels/s);
  await expect(attendance.locator('dd')).toHaveText(['Onbekend', 'Nee', 'Ja']);
  expect((await agent(request, 'PATCH', path, { revision: 2, changes: { stop: true } })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('main')).toContainText('Deze lessenreeks is afgelopen.');
  expect((await request.get(`${current}/${date}`)).status()).toBe(200);
  await agent(request, 'DELETE', path, { revision: 3 });
  for (const url of item.urls) expect((await request.get(`${url}/${date}`, { maxRedirects: 0 })).status()).toBe(404);
});
