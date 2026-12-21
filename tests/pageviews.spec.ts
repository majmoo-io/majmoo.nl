import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, request as forward } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import { eq, sql } from 'drizzle-orm';
import { db } from '../src/server/db.ts';
import { events } from '../src/server/schema.ts';
import { createEvent, organisation } from './agent.ts';

type Report = { endpoint: string; headers: Record<string, string>; payload: { url: string } };

test('the built site counts public loads on the server and respects the browser preference', async ({ request, page }) => {
  test.skip(process.env.E2E_BUILT !== '1', 'Exercises middleware in the standalone server.');
  const first = await organisation(request, 'Eerste organisator');
  const second = await organisation(request, 'Tweede organisator');
  const event = await createEvent(request, {
    organiserIds: [first.id, second.id], date: '2000-01-03', recurrence: { frequency: 'weekly', weeks: 2 },
  });
  const [canonical, alias] = event.urls.map(url => new URL(url).pathname);
  await db.update(events).set({ recurrence: sql`${events.recurrence} || jsonb_build_object(
    'publishedAt', ${Date.parse('2000-01-01T10:00Z')}::bigint, 'confirmedFrom', '2000-01-03')` })
    .where(eq(events.key, event.key));
  const reports: Report[] = [];
  // Replace fetch before any server modules load. No request can reach the live collector.
  const server = spawn(process.execPath, ['--input-type=module', '--eval', `
    globalThis.fetch = async (endpoint, init) => {
      process.send({ endpoint, headers: init.headers, ...JSON.parse(init.body) });
      return new Response(null, { status: 503 });
    };
    await import('./dist/server/entry.mjs');
  `], {
    env: {
      ...process.env, HOST: '127.0.0.1', PORT: '0', SITE_ORIGIN: 'https://majmoo.nl',
      UMAMI_ENABLED: 'true', UMAMI_RELAY: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const closed = once(server, 'close');
  let logs = '';
  server.stdout!.on('data', chunk => { logs += chunk; });
  server.stderr!.on('data', chunk => { logs += chunk; });
  server.on('message', report => reports.push(report as Report));
  const origin = () => logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  const external: string[] = [];
  // Playwright routing only rewrites the first request in a redirect chain.
  const proxy = createServer((req, res) => {
    const headers = { ...req.headers, host: 'majmoo.nl', 'x-forwarded-proto': 'https', 'x-forwarded-for': '192.0.2.1' };
    if (headers.origin) headers.origin = 'https://majmoo.nl';
    const upstream = forward(origin()!, { method: req.method, path: req.url, headers }, response => {
      res.writeHead(response.statusCode!, response.headers);
      response.pipe(res);
    });
    upstream.on('error', () => res.destroy());
    req.pipe(upstream);
  });
  try {
    await expect.poll(origin).toBeTruthy();
    proxy.listen(0, '127.0.0.1');
    await once(proxy, 'listening');
    const local = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    await page.route('**/*', async route => {
      const req = route.request();
      if (new URL(req.url()).origin === local) return route.continue();
      external.push(req.url());
      await route.abort();
    });

    const preview = await request.get(`${origin()}/`, {
      headers: { host: 'preview.test', 'x-forwarded-host': 'majmoo.nl', 'x-forwarded-proto': 'https' },
    });
    expect(preview.status()).toBe(200);
    expect((await request.get(`${local}/agenda.ics`)).status()).toBe(200);
    expect((await request.get(`${local}/`, { headers: { 'sec-purpose': 'prefetch' } })).status()).toBe(200);
    expect((await request.get(`${local}/unknown/missing`)).status()).toBe(404);
    // Older browsers rely on Origin alone for the cross-site form check.
    for (const [source, status] of [['https://example.test', 403], ['https://majmoo.nl', 303]] as const) {
      const response = await request.post(`${origin()}/privacy`, {
        form: { keuze: 'uit' }, maxRedirects: 0,
        headers: { host: 'majmoo.nl', 'x-forwarded-proto': 'https', origin: source },
      });
      expect(response.status(), source).toBe(status);
      if (status === 303) {
        // The browser has not saved the API client's opt-out cookie.
        await page.goto(local + response.headers().location);
        await expect(page.getByRole('alert')).toContainText('Je keuze is niet opgeslagen');
      }
    }
    for (const path of ['/', '/?q=synthetic-search#fragment', '/?periode=afgelopen', canonical, alias, `${alias}/2000-01-03`, '/privacy']) {
      expect((await page.goto(local + path))?.status(), path).toBe(200);
      await expect(page.locator('script[src*="umami"]')).toHaveCount(0);
    }
    const expectedPaths = ['/', '/', '/afgelopen', canonical, canonical, `${canonical}/2000-01-03`, '/privacy'];
    const paths = () => reports.map(r => r.payload.url);
    await expect.poll(paths).toEqual(expectedPaths);
    await expect(page.getByRole('status')).toHaveText('Je paginaweergaven tellen mee in deze browser.');
    await expect(page.getByRole('link', { name: 'info@majmoo.nl' })).toHaveAttribute('href', 'mailto:info@majmoo.nl');
    await expect(page.getByRole('main')).toContainText('gerechtvaardigd belang');
    await expect(page.getByRole('main')).toContainText('zes maanden');
    await expect(page.getByRole('main')).toContainText('Verenigde Staten');
    await expect(page.getByRole('link', { name: 'Autoriteit Persoonsgegevens' })).toHaveAttribute('href', /^https:\/\/autoriteitpersoonsgegevens\.nl\//);
    await page.getByRole('button', { name: 'Niet meer meetellen' }).click();
    await expect(page.getByRole('button', { name: 'Weer meetellen' })).toBeVisible();
    expect(await page.context().cookies()).toContainEqual(expect.objectContaining({ name: 'majmoo_opt_out', secure: true }));
    await page.goto(local + alias);
    await page.reload();
    await page.goto(`${local}/privacy`);
    expect(paths()).toEqual(expectedPaths);
    await page.getByRole('button', { name: 'Weer meetellen' }).click();
    await expect(page.getByRole('button', { name: 'Niet meer meetellen' })).toBeVisible();
    await page.goto(`${local}/`);
    await page.reload();
    await expect.poll(paths).toEqual([...expectedPaths, '/privacy', '/', '/']);
    expect(external).toEqual([]);
    expect(JSON.stringify(reports)).not.toMatch(/synthetic-search|fragment|192\.0\.2\.1|majmoo_opt_out|Mozilla/i);
    for (const report of reports) {
      expect(report.endpoint).toBe('http://majmoo-umami.majmoo-nl.svc.cluster.local:8080/api/send');
      expect(report.headers).toEqual({ 'Content-Type': 'application/json', 'User-Agent': 'Majmoo/1.0 (pageviews; majmoo.nl)' });
    }
  } finally {
    proxy.close();
    server.kill();
    await closed;
  }
});
