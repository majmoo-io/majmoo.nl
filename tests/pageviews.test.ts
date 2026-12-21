import type { APIContext } from 'astro';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { onRequest } from '@/middleware';

const send = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', send.mockReset().mockImplementation(async () => new Response(null)));
  vi.stubEnv('UMAMI_ENABLED', 'true');
  vi.stubEnv('UMAMI_RELAY', undefined);
  vi.stubEnv('SITE_ORIGIN', 'https://majmoo.nl');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function visit(path: string, options: {
  method?: string; headers?: Record<string, string>; status?: number; type?: string;
  optedOut?: boolean; canonical?: string | false; route?: string; rewrite?: string;
} = {}) {
  const url = new URL(path, 'https://majmoo.nl');
  const request = new Request(url, {
    method: options.method,
    headers: {
      host: 'majmoo.nl', 'user-agent': 'Mozilla/5.0 SyntheticBrowser', cookie: 'other=private',
      referer: 'https://example.test/secret', 'x-forwarded-for': '192.0.2.1', ...options.headers,
    },
  });
  const context = {
    url, request, routePattern: options.route ?? url.pathname, locals: {},
    cookies: { get: (name: string) => name === 'majmoo_opt_out' && options.optedOut ? { value: '1' } : undefined },
  } as unknown as APIContext;
  const response = new Response(null, {
    status: options.status, headers: { 'content-type': options.type ?? 'text/html; charset=utf-8' },
  });
  expect(await onRequest(context, async () => {
    Object.assign(context.locals, { pageviewPath: options.canonical });
    if (options.rewrite) {
      expect(await onRequest({ ...context, routePattern: options.rewrite }, async () => response)).toBe(response);
    }
    return response;
  })).toBe(response);
}

it('counts public loads once with only the site and public path, including aliases and future routes', async () => {
  await visit('/?q=test#hash');
  await visit('/afgelopen?stad=Test');
  await visit('/partner/les', { canonical: '/org/les?q=test#hash' });
  await visit('/org/les/2026-01-02', { canonical: '/org/les/2026-01-02' });
  await visit('/privacy');
  await visit('/nieuw');
  const paths = send.mock.calls.map(([endpoint, init]) => {
    expect(endpoint).toBe('https://gateway.umami.is/api/send');
    expect(init).toEqual({
      method: 'POST', redirect: 'error', signal: expect.any(AbortSignal),
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Majmoo/1.0 (pageviews; majmoo.nl)' },
      body: expect.any(String),
    });
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual({
      type: 'event',
      payload: { hostname: 'majmoo.nl', website: '6933ccde-a712-48c4-905c-137de5950f42', url: expect.any(String) },
    });
    return body.payload.url;
  });
  expect(paths).toEqual(['/', '/afgelopen', '/org/les', '/org/les/2026-01-02', '/privacy', '/nieuw']);
});

it('counts a new dynamic route without copying arbitrary path segments', async () => {
  await visit('/nieuw/secret', { route: '/nieuw/[slug]' });
  expect(JSON.parse(String(send.mock.calls[0]?.[1]?.body)).payload.url).toBe('/nieuw/[slug]');
});

it('can route the same report through only the fixed private collector', async () => {
  await visit('/?q=private');
  vi.stubEnv('UMAMI_RELAY', 'true');
  await visit('/?q=private');
  await visit('/', { optedOut: true });
  vi.stubEnv('UMAMI_RELAY', 'https://other.invalid');
  await visit('/');
  expect(send.mock.calls.map(([url]) => url)).toEqual([
    'https://gateway.umami.is/api/send',
    'http://majmoo-umami.majmoo-nl.svc.cluster.local:8080/api/send',
    'https://gateway.umami.is/api/send',
  ]);
  expect(send.mock.calls[1][1]?.body).toEqual(send.mock.calls[0][1]?.body);
});

it('distinguishes public organisers from excluded routes with the same prefix', async () => {
  const route = '/[org]/[slug]/[...date]';
  for (const org of ['og', 'private']) {
    const canonical = `/${org}/les`;
    await visit(canonical, { route, canonical });
    await visit('/partner/les', { route, canonical });
    await visit('/partner/les/2000-01-03', { route, canonical: `${canonical}/2000-01-03` });
    await visit(canonical, { route: `/${org}/[slug]`, canonical: '/nieuw' });
  }
  expect(send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).payload.url)).toEqual([
    '/og/les', '/og/les', '/og/les/2000-01-03', '/private/les', '/private/les', '/private/les/2000-01-03',
  ]);
});

it('counts only the final public destination when Astro reruns middleware for a rewrite', async () => {
  await visit('/verwijzing', { rewrite: '/nieuw' });
  await visit('/leden', { rewrite: '/private/[account]' });
  expect(send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).payload.url)).toEqual(['/nieuw']);
});

it('requires the runtime switch, production origin and actual production host', async () => {
  await visit('/', { headers: { host: 'preview.test', 'x-forwarded-host': 'majmoo.nl' } });
  vi.stubEnv('SITE_ORIGIN', 'https://preview.test');
  await visit('/');
  vi.stubEnv('SITE_ORIGIN', 'https://majmoo.nl');
  for (const setting of [undefined, 'false', '1']) {
    vi.stubEnv('UMAMI_ENABLED', setting);
    await visit('/');
  }
  expect(send).not.toHaveBeenCalled();
});

it('skips objections, private pages, non-page requests, redirects and errors', async () => {
  await visit('/', { optedOut: true });
  await visit('/account', { canonical: false });
  await visit('/api/private/events', { canonical: '/' });
  for (const path of ['/api/public', '/private/order', '/flyers/doc/1', '/agenda.ics', '/og/home.jpg']) {
    await visit(path);
  }
  for (const method of ['HEAD', 'POST']) await visit('/', { method });
  for (const status of [204, 301, 302, 304, 404, 503]) await visit('/', { status });
  for (const type of ['application/json', 'image/png', 'text/calendar']) await visit('/', { type });
  expect(send).not.toHaveBeenCalled();
});

it('excludes preview agents, crawlers, subresources and speculative navigations', async () => {
  for (const agent of [
    'Googlebot', 'GoogleOther', 'Google-InspectionTool/1.0', 'bingbot', 'facebookexternalhit',
    'WhatsApp/2.0', 'Twitterbot', 'Slackbot', 'LinkedInBot',
  ]) {
    await visit('/', { headers: { 'user-agent': agent } });
  }
  for (const header of ['purpose', 'sec-purpose', 'x-moz']) {
    await visit('/', { headers: { [header]: 'prefetch;prerender' } });
  }
  await visit('/', { headers: { 'sec-fetch-dest': 'empty' } });
  expect(send).not.toHaveBeenCalled();
});

it('returns pages while sixteen sends hang and frees capacity on timeout, rejection and HTTP failure', async () => {
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
  send.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
  }));
  for (let i = 0; i < 17; i++) await visit('/');
  expect(send).toHaveBeenCalledTimes(16);
  expect(timeout).toHaveBeenCalledWith(2000);
  controller.abort();
  await new Promise(resolve => setImmediate(resolve));
  const unavailable = new Response('unavailable', { status: 503 });
  send.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(unavailable);
  await visit('/');
  await visit('/');
  expect(send).toHaveBeenCalledTimes(18);
  expect(unavailable.bodyUsed).toBe(true);
});
