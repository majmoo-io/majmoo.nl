import { Temporal } from '@js-temporal/polyfill';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { db } from '../src/server/db.ts';
import { events } from '../src/server/schema.ts';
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
  await db.update(events).set({ revisedAt: new Date('2025-01-02T03:04:05Z') }).where(eq(events.key, item.key));
  const uid = `UID:${item.slug}-${date}@majmoo.nl`;
  const before = (await feed(request)).filter(e => e.includes(item.slug));
  expect(before).toHaveLength(8);
  expect(before.find(e => e.includes(uid))).toContain('SEQUENCE:1');
  expect(before.find(e => e.includes(uid))).toContain('DTSTAMP:20250102T030405Z');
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
  expect(entry).toMatch(/^DTSTAMP:\d{8}T\d{6}Z/m);
  expect(entry).not.toContain('DTSTAMP:20250102T030405Z');
  expect((await feed(request)).find(e => e.includes(uid))).toBe(entry);
  expect(entry).toContain(`DTSTART;VALUE=DATE:${moved.replaceAll('-', '')}`);
  expect(entry).toContain('LOCATION:Leiden');
  expect(entry).toContain('Voertaal: Engels');
  expect(after.join('')).not.toContain(`${item.slug}-${day.add({ days: 7 })}`);
  const single = await request.get(`${item.url}/${moved}.ics?les=${date}`);
  expect(await single.text()).toContain(uid);
  expect((await agent(request, 'DELETE', `events/${item.key}`, { revision: 2, cancelled: true })).status()).toBe(200);
  expect((await feed(request)).join('')).not.toContain(item.slug);
  expect((await request.get(`${item.url}/${moved}.ics?les=${date}`)).status()).toBe(404);
  expect((await request.get(item.url)).status()).toBe(200);
});

const address = 'https://majmoo.nl/agenda.ics';

test('subscribe from an empty search, copy the unfiltered feed and return by keyboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('/?taal=en&stad=onbekend&q=zoekterm');
  await expect(page.getByText('Geen activiteiten gevonden.')).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Abonneren' });
  await expect(trigger).toBeVisible();
  const panel = page.locator('#subscription');
  const google = panel.getByText('Google Agenda', { exact: true });
  const field = page.getByRole('textbox', { name: 'Agendalink' });
  const copy = page.getByRole('button', { name: 'Kopieer agendalink' });
  for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await trigger.press('Enter');
    await expect(panel).toBeInViewport({ ratio: 1 });
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(18);
    expect(box.x + box.width).toBeLessThanOrEqual(width - 18);
    expect(box.y).toBeGreaterThanOrEqual(12);
    await expect(panel.getByText('Je filters gelden alleen op deze website.')).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Apple Agenda' })).toHaveAttribute('href', 'webcal://majmoo.nl/agenda.ics');
    await google.press('Enter');
    await expect(panel.getByText(/alleen op een computer/)).toBeVisible();
    await expect(panel.getByText('Outlook', { exact: true })).toBeHidden();
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(field).toHaveValue(address);
    await expect(field).not.toBeEditable();
    expect(await field.evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
    await field.click();
    expect(await field.evaluate((e: HTMLInputElement) => [e.selectionStart, e.selectionEnd])).toEqual([0, address.length]);
    await page.keyboard.press('Tab');
    await expect(copy).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(panel.getByRole('status')).toHaveText('Link gekopieerd');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
    await google.press('Enter');
    await expect(google).toBeFocused();
    await expect(field).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(page.getByRole('searchbox')).toHaveValue('zoekterm');
    await expect(page).toHaveURL('/?taal=en&stad=onbekend&q=zoekterm');
  }
  await page.getByRole('link', { name: 'Afgelopen' }).click();
  await expect(trigger).toHaveCount(0);
});

test('enlarged instructions and copy control stay reachable on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto('/?q=zoekterm');
  await page.addStyleTag({ content: 'body * {font-size: max(24px, 1em) !important}' });
  await page.getByRole('button', { name: 'Abonneren' }).click();
  const panel = page.locator('#subscription');
  await panel.getByText('Google Agenda', { exact: true }).click();
  const copy = panel.getByRole('button', { name: 'Kopieer agendalink' });
  await copy.scrollIntoViewIfNeeded();
  await expect(copy).toBeInViewport({ ratio: 1 });
  await copy.click();
  await expect(panel.getByRole('status')).toBeInViewport({ ratio: 1 });
  expect(await panel.evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
  // Headless Chromium can include the reserved scrollbar gutter in the root's clientWidth
  expect(await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.offsetWidth;
  })).toBe(0);
});

test('a blocked clipboard leaves the address selected for manual copy', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new DOMException('Denied', 'NotAllowedError'); } },
    });
  });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Abonneren' });
  await trigger.click();
  await expect(page.getByText('Je filters gelden alleen op deze website.')).toHaveCount(0);
  await page.getByText('Outlook', { exact: true }).click();
  await expect(page.getByText('Abonneren via web')).toBeVisible();
  await page.getByRole('button', { name: 'Kopieer agendalink' }).click();
  const field = page.getByRole('textbox', { name: 'Agendalink' });
  await expect(field).toBeFocused();
  expect(await field.evaluate((e: HTMLInputElement) => e.value.slice(e.selectionStart!, e.selectionEnd!))).toBe(address);
  await expect(page.getByRole('status')).toHaveText('Kopieer de geselecteerde link zelf.');
  await page.getByRole('button', { name: 'Sluiten', exact: true }).click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(page.getByText('Andere agenda', { exact: true })).toBeVisible();
});

test('Escape restores the opener while an outside click can focus search', async ({ page }) => {
  await page.goto('/?q=zoekterm');
  const trigger = page.getByRole('button', { name: 'Abonneren' });
  const panel = page.locator('#subscription');
  const search = page.getByRole('searchbox');
  await trigger.click();
  await panel.getByText('Andere agenda', { exact: true }).click();
  await panel.getByRole('textbox').click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await search.click({ position: { x: 8, y: 20 } });
  await expect(panel).toBeHidden();
  await expect(search).toBeFocused();
});

test.describe('touch calendar setup', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  test('tapping the field keeps the whole address selected without clipboard access', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Abonneren' }).tap();
    await page.getByText('Andere agenda', { exact: true }).tap();
    const field = page.getByRole('textbox', { name: 'Agendalink' });
    const selected = () => field.evaluate((e: HTMLInputElement) => e.value.slice(e.selectionStart!, e.selectionEnd!));
    await field.tap();
    await expect.poll(selected).toBe(address);
    await page.getByRole('button', { name: 'Kopieer agendalink' }).tap();
    await expect(page.getByRole('status')).toHaveText('Kopieer de geselecteerde link zelf.');
    await expect.poll(selected).toBe(address);
  });
});

test.describe('scriptless calendar setup', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
  test('the subscription instructions and address are available without clipboard code', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Abonneren' }).click();
    await page.getByText('Andere agenda', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Agendalink' })).toHaveValue(address);
    await expect(page.getByRole('button', { name: 'Kopieer agendalink' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Sluiten', exact: true }).click();
    await expect(page.getByRole('searchbox')).toBeVisible();
  });
});
