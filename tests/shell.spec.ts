import { expect, test } from '@playwright/test';

test('Dutch site identity', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Agenda · Majmoo.nl');
  await expect(page.getByRole('link', { name: 'Majmoo.nl', exact: true })).toHaveAttribute('href', '/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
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
