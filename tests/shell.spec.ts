import { expect, test } from '@playwright/test';

test('Dutch site identity', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Agenda · Majmoo.nl');
  await expect(page.getByRole('link', { name: 'Majmoo.nl', exact: true })).toHaveAttribute('href', '/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
});

test.describe('Volg ons without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('both agenda periods link directly to the three Majmoo.nl channels below the artwork', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Volg Majmoo.nl' });
    const links = nav.getByRole('link');
    const urls = [
      'https://x.com/majmoo_nl',
      'https://www.instagram.com/majmoo_nl/',
      'https://whatsapp.com/channel/0029VbFH6Vl5kg6xIfcOWR1Q',
    ];

    for (const path of ['/?q=geen-resultaat-0058', '/afgelopen']) {
      await page.goto(path);
      await expect(nav.getByText('Volg ons', { exact: true })).toBeVisible();
      await expect(links).toHaveCount(urls.length);
      for (const [i, url] of urls.entries()) {
        await expect(links.nth(i)).toHaveAttribute('href', url);
      }

      for (const [width, height] of [[320, 568], [1280, 600]]) {
        await page.setViewportSize({ width, height });
        await page.getByRole('link', { name: 'Majmoo.nl', exact: true }).press('Tab');
        await expect(links.first()).toBeFocused();
        await expect(nav).toBeInViewport({ ratio: 1 });
        const art = (await page.locator('.landscape').boundingBox())!;
        const row = (await nav.boundingBox())!;
        expect(row.y).toBeGreaterThanOrEqual(art.y + art.height);
        expect(row.y + row.height + 5).toBeLessThanOrEqual(height);
        for (const link of await links.all()) {
          await expect(link).toBeInViewport({ ratio: 1 });
          const box = (await link.boundingBox())!;
          expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        }
        await links.last().press('Tab');
        const privacy = page.getByRole('link', { name: 'Privacy' });
        await expect(privacy).toBeFocused();
        await expect(privacy).toBeInViewport({ ratio: 1 });
      }
    }
  });
});

test('public pages declare a favicon and serve both icon formats', async ({ page, request }) => {
  for (const path of ['/', '/afgelopen']) {
    await page.goto(path);
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/favicon.svg');
    await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  }
  const svg = await request.get('/favicon.svg');
  expect(svg.ok()).toBe(true);
  expect(svg.headers()['content-type']).toMatch(/^image\/svg\+xml/);
  const ico = await request.get('/favicon.ico');
  expect(ico.ok()).toBe(true);
  expect((await ico.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
});

test('the illustration stays still on reload and when switching periods', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const illustration = page.locator('.landscape img');
  const appearance = () => illustration.evaluate(image => {
    const { x, y, width, height } = image.getBoundingClientRect();
    return { x, y, width, height, opacity: getComputedStyle(image).opacity };
  });

  await page.goto('/');
  await illustration.evaluate(image => Promise.all(image.getAnimations().map(animation => animation.finished)));
  const settled = await appearance();
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await appearance()).toEqual(settled);
  await page.getByRole('link', { name: 'Afgelopen' }).click();
  expect(await appearance()).toEqual(settled);
});

test('a late Manrope response cannot resize the painted heading', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  await page.route(/\.woff2(?:\?|$)/, async route => {
    await gate.promise;
    await route.continue();
  });
  const width = () => page.getByRole('heading', { level: 1 }).evaluate(el => {
    const text = document.createRange();
    text.selectNodeContents(el);
    return text.getBoundingClientRect().width;
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
  const before = await width();
  gate.resolve();
  await page.evaluate(async () => {
    await document.fonts.load('560 72px Manrope');
    await document.fonts.ready;
  });
  expect(await width()).toBe(before);
  const fonts = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.includes('.woff2')).map(entry => (entry as PerformanceResourceTiming).initiatorType));
  expect(fonts).toEqual(['link']);
});
