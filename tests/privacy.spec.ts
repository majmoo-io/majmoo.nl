import { once } from 'node:events';
import { request as post, type IncomingMessage } from 'node:http';
import { expect, test } from '@playwright/test';
import { createEvent } from './agent';

test.use({ javaScriptEnabled: false });

test('both empty agendas put Privacy directly under Volg ons without a second divider', async ({ page }) => {
  for (const path of ['/?q=empty-0061', '/afgelopen?q=empty-0061']) {
    await page.goto(path);
    const social = page.getByRole('navigation', { name: 'Volg Majmoo.nl' });
    const link = page.getByRole('link', { name: 'Privacy', exact: true });
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', '/privacy');
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
    await expect(link).toHaveCSS('border-top-width', '0px');
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const row = (await social.boundingBox())!;
      const box = (await link.boundingBox())!;
      expect(box.x).toBeCloseTo(row.x);
      expect(box.y).toBeCloseTo(row.y + row.height);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      if (width > 900) {
        expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
      }
    }
  }
});

test('lectures keep one accessible Privacy link after the article', async ({ request, page }) => {
  const lecture = await createEvent(request, { date: '2099-01-02' });
  await page.goto(lecture.url);
  const footer = page.getByRole('contentinfo');
  const link = footer.getByRole('link', { name: 'Privacy' });
  await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(1);
  await expect(link).toHaveAttribute('href', '/privacy');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const main = (await page.getByRole('main').boundingBox())!;
    const bottom = (await footer.boundingBox())!;
    expect(bottom.y).toBeGreaterThanOrEqual(main.y + main.height);
    expect(bottom.x).toBeCloseTo(main.x);
    expect(bottom.width).toBeCloseTo(main.width);
    const box = (await link.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
  await link.click();
  await expect(page).toHaveTitle('Privacy · Majmoo.nl');
  await page.getByRole('link', { name: 'Terug naar de agenda' }).click();
  await expect(page).toHaveURL('/');
});

test('keyboard users can opt out in advance, reload, and undo it without JavaScript', async ({ page, context }) => {
  const response = await page.goto('/privacy');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['cache-control']).toBe('no-store, no-transform');
  await expect(page.getByRole('link', { name: 'info@majmoo.nl' })).toHaveAttribute('href', 'mailto:info@majmoo.nl');
  await expect(page.getByText('We tellen op dit moment geen paginaweergaven.')).toBeVisible();
  const optOut = page.getByRole('button', { name: 'Niet meer meetellen' });
  const optIn = page.getByRole('button', { name: 'Weer meetellen' });
  const preference = async () => (await context.cookies()).find(c => c.name === 'majmoo_opt_out');
  expect(await preference()).toBeUndefined();
  await expect(optOut).toBeVisible();
  await page.getByRole('link', { name: 'Terug naar de agenda' }).press('Tab');
  await expect(optOut).toBeFocused();
  expect(await optOut.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    expect((await optOut.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Enter');
  await expect(optIn).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Je paginaweergaven tellen niet mee in deze browser.');
  const cookie = await preference();
  expect(cookie).toMatchObject({ value: '1', path: '/', httpOnly: true, sameSite: 'Lax', domain: '127.0.0.1' });
  expect(Math.abs(cookie!.expires - Date.now() / 1000 - 31536000)).toBeLessThan(30);
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy' }).click();
  await page.reload();
  await expect(optIn).toBeVisible();
  await optIn.click();
  await expect(optOut).toBeVisible();
  expect(await preference()).toBeUndefined();
  await expect(page.getByRole('status')).toContainText('als we weer gaan tellen');
});

test('a browser that discards the cookie sees a retry instead of a saved preference', async ({ request, page, baseURL }) => {
  const response = await request.post('/privacy', {
    form: { keuze: 'uit' }, headers: { Origin: baseURL!, 'Sec-Fetch-Site': 'same-origin' }, maxRedirects: 0,
  });
  expect(response.status()).toBe(303);
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(response.headers()['set-cookie']).toContain('majmoo_opt_out=1');
  // The page and the API client have separate cookie jars.
  await page.goto(response.headers().location);
  await expect(page.getByRole('alert')).toContainText('Je keuze is niet opgeslagen');
  await expect(page.getByRole('button', { name: 'Weer meetellen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Niet meer meetellen' }).click();
  await expect(page.getByRole('button', { name: 'Weer meetellen' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goto('/privacy?keuze=aan');
  await expect(page.getByRole('status')).toContainText('tellen niet mee');
  await expect(page.getByRole('button')).toHaveAccessibleName('Weer meetellen');
});

test('cross-origin or invalid requests cannot change the preference', async ({ request, baseURL }) => {
  for (const [origin, keuze, status] of [['https://example.test', 'aan', 403], [baseURL!, 'invalid', 400]] as const) {
    const response = await request.post('/privacy', {
      form: { keuze }, headers: { Origin: origin, 'Sec-Fetch-Site': status === 403 ? 'cross-site' : 'same-origin' },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(status);
    expect(response.headers()['set-cookie']).toBeUndefined();
  }
});

test('only small URL-encoded privacy choices can change the cookie', async ({ request, baseURL }) => {
  const headers = { origin: baseURL!, 'sec-fetch-site': 'same-origin' };
  const options = { headers, maxRedirects: 0 };
  const extra = 'x'.repeat(256);
  const oversized = await request.post('/privacy', { ...options, form: { keuze: 'uit', extra } });
  const multipart = await request.post('/privacy', { ...options, multipart: { keuze: 'uit' } });
  for (const [response, status] of [[oversized, 413], [multipart, 415]] as const) {
    expect.soft(response.status()).toBe(status);
    expect.soft(response.headers()['set-cookie']).toBeUndefined();
    expect(response.headers()['cache-control']).toBe('no-store');
  }

  const upload = post(new URL('/privacy', baseURL), {
    method: 'POST', headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' },
  });
  const received = once(upload, 'response');
  upload.write('keuze=uit&extra=');
  upload.end(extra);
  const [response] = await received as [IncomingMessage];
  response.resume();
  expect(response.statusCode).toBe(413);
  expect(response.headers['set-cookie']).toBeUndefined();
  expect(response.headers['cache-control']).toBe('no-store');
});
