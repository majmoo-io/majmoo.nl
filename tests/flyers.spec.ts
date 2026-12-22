import { randomUUID } from 'node:crypto';
import { channel } from 'node:diagnostics_channel';
import type { ClientRequest } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { serve } from '../src/server/flyers.ts';
import { agent, createEvent, organisation } from './agent.ts';

const originalBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNgaGAAAAEEAIEl6+oTAAAAAElFTkSuQmCC',
  'base64',
);
const png = { name: 'flyer.png', mimeType: 'image/png', buffer: originalBytes };
const webp = {
  name: 'flyer.webp', mimeType: 'image/webp',
  buffer: Buffer.from('UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoBAAEAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=', 'base64'),
};
const pdf = { name: 'flyer.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF\n') };

function upload(request: APIRequestContext, key: string, revision: number | string, file: typeof png) {
  return request.put(`/api/private/events/${key}/flyer`, {
    headers: { Authorization: `Bearer ${process.env.PUBLISH_TOKEN}` },
    multipart: { revision, file },
  });
}

async function checkHead(request: APIRequestContext, url: string, current?: typeof png) {
  const response = await request.fetch(url, { method: 'HEAD' });
  expect(response.status()).toBe(current ? 200 : 404);
  expect(response.headers()).toMatchObject({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  expect(response.headers()['content-type']).toBe(current?.mimeType);
  if (current) expect(response.headers()['content-length']).toBe(String(current.buffer.length));
  expect(await response.body()).toHaveLength(0);
}

test('HEAD requests only S3 metadata, even before Astro discards response bodies', async ({ request }) => {
  const listing = await createEvent(request);
  const uploaded = await upload(request, listing.key, listing.revision, png);
  expect(uploaded.status()).toBe(200);
  const version = (await uploaded.json()).flyerUrl.split('/').pop();
  const requests = channel('http.client.request.start');
  const methods: string[] = [];
  function observe(message: unknown) {
    const { request } = message as { request: ClientRequest };
    if (request.path.includes(version)) methods.push(request.method);
  }
  requests.subscribe(observe);
  try {
    const response = await serve(listing.slug, version, 'HEAD');
    expect(response.status).toBe(200);
    expect(methods).toEqual(['HEAD']);
    expect(response.body).toBeNull();
  } finally {
    requests.unsubscribe(observe);
  }
});

test('original flyer', async ({ request, page }) => {
  const listing = await createEvent(request, { address: 'Singel 11' });
  const first = await upload(request, listing.key, listing.revision, png);
  expect(first.status()).toBe(200);
  const attached = await first.json();
  expect(attached).toEqual({ ...listing, revision: 2, flyerUrl: expect.any(String) });
  expect(attached.flyerUrl).toMatch(new RegExp(`^/flyers/${listing.slug}/[a-f0-9-]{36}$`));
  await checkHead(request, attached.flyerUrl, png);
  const response = await request.get(attached.flyerUrl);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    'content-type': 'image/png', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
  });
  expect(await response.body()).toEqual(originalBytes);

  await page.goto(listing.url);
  const main = page.getByRole('main');
  const link = main.getByRole('link', { name: /Originele flyer/ });
  await expect(main).toContainText(/Singel 11.*Originele flyer/s);
  await expect(link).toHaveAttribute('href', attached.flyerUrl);
  const preview = main.locator('img[src^="/flyers/"]');
  await expect(preview).toHaveAttribute('src', attached.flyerUrl);
  await expect(preview).toHaveJSProperty('naturalWidth', 1);

  const replacement = await upload(request, listing.key, attached.revision, pdf);
  expect(replacement.status()).toBe(200);
  const current = await replacement.json();
  expect(current).toEqual({ ...listing, revision: 3, flyerUrl: expect.any(String) });
  await checkHead(request, attached.flyerUrl);
  await checkHead(request, current.flyerUrl, pdf);
  expect((await request.get(attached.flyerUrl)).status()).toBe(404);
  const document = await request.get(current.flyerUrl);
  expect(document.headers()['content-type']).toBe('application/pdf');
  expect(await document.body()).toEqual(pdf.buffer);
  await page.reload();
  await expect(link).toHaveAttribute('href', current.flyerUrl);
  await expect(preview).toHaveCount(0);

  const withdrawal = await agent(request, 'DELETE', `events/${listing.key}`, { revision: current.revision });
  expect(withdrawal.status()).toBe(200);
  await checkHead(request, current.flyerUrl);
  expect((await request.get(current.flyerUrl)).status()).toBe(404);
  expect((await upload(request, listing.key, 4, png)).status()).toBe(409);
});

test('a cancellation page never exposes a withdrawn flyer by link, GET or HEAD', async ({ request, page }) => {
  const listing = await createEvent(request, { date: '2099-01-01' });
  const { flyerUrl } = await (await upload(request, listing.key, 1, png)).json();
  await checkHead(request, flyerUrl, png);
  expect((await agent(request, 'DELETE', `events/${listing.key}`, { revision: 2, cancelled: true })).status()).toBe(200);
  await checkHead(request, flyerUrl);
  expect((await request.get(flyerUrl)).status()).toBe(404);
  expect((await upload(request, listing.key, 3, png)).status()).toBe(409);
  expect((await page.goto(listing.url))?.status()).toBe(200);
  await expect(page.getByText('Originele flyer')).toHaveCount(0);
  await expect(page.locator('img[src^="/flyers/"]')).toHaveCount(0);
});

test('joint listing renders once and keeps one original across current and former share links', async ({ request, page }) => {
  const title = `Samen ${randomUUID()} 2027-01-15`;
  const a = await organisation(request, 'De Bron');
  const b = await organisation(request, 'Wijsheid');
  const key = randomUUID();
  const first = await createEvent(request, { title, key, date: '2099-12-18', organiserIds: [a.id],
    recurrence: { frequency: 'weekly' } });
  await createEvent(request, { title, date: '2099-12-18', organiserIds: [b.id] });
  const edit = async (revision: number, organiserIds: string[]) => {
    const response = await agent(request, 'PATCH', `events/${key}`, { revision, changes: { organiserIds } });
    expect(response.status()).toBe(200);
    return response.json();
  };
  const { urls } = await edit(1, [a.id, b.id]);
  const uploaded = await (await upload(request, key, 2, png)).json();
  expect(uploaded.urls).toEqual(urls);
  const paths = urls.map((url: string) => new URL(url).pathname);
  for (const url of urls) {
    expect((await request.get(url, { maxRedirects: 0 })).status()).toBe(200);
    await page.goto(url);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://majmoo.nl${paths[0]}`);
    await expect(page.getByRole('main')).toContainText(/Organisatoren.*De Bron.*Wijsheid/s);
    await expect(page.getByRole('link', { name: 'Originele flyer' })).toHaveAttribute('href', uploaded.flyerUrl);
  }
  await edit(3, [b.id, a.id]);
  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await expect(page.locator(`a[href="${paths[0]}"], a[href="${paths[1]}"]`)).toHaveCount(1);
  await expect(page.locator(`a[href="${paths[1]}"]`)).toHaveCount(1);
  await page.goto(urls[0]);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://majmoo.nl${paths[1]}`);
  const legacy = `/agenda/${first.slug}`;
  expect((await request.get(legacy, { maxRedirects: 0 })).headers().location).toBe(paths[1]);
  await edit(4, [b.id]);
  for (const url of [first.url, urls[0]]) {
    const redirect = await request.get(url, { maxRedirects: 0 });
    expect(redirect.status()).toBe(302);
    expect(redirect.headers()).toMatchObject({ location: paths[1], 'cache-control': 'no-store' });
  }
  await edit(5, [a.id, b.id]);
  expect((await request.get(urls[0], { maxRedirects: 0 })).status()).toBe(200);
  const current = await (await upload(request, key, 6, pdf)).json();
  await checkHead(request, uploaded.flyerUrl);
  await checkHead(request, current.flyerUrl, pdf);
  await agent(request, 'PATCH', `events/${key}`, { revision: 7, changes: { stop: true } });
  await page.goto(urls[1]);
  await expect(page.getByRole('link', { name: /Originele flyer/ })).toHaveCount(0);
  await agent(request, 'DELETE', `events/${key}`, { revision: 8 });
  for (const url of [...urls, first.url, legacy, current.flyerUrl]) {
    expect((await request.get(url, { maxRedirects: 0 })).status()).toBe(404);
  }
});

test('racing uploads', async ({ request }) => {
  const { key, revision, slug } = await createEvent(request);
  const files = [png, webp];
  const results = await Promise.all(files.map(file => upload(request, key, revision, file)));
  const statuses = results.map(result => result.status());
  expect(statuses.sort()).toEqual([200, 409]);
  const winner = results.findIndex(result => result.ok());
  const { flyerUrl } = await results[winner].json();
  const response = await request.get(flyerUrl);
  expect(response.headers()['content-type']).toBe(files[winner].mimeType);
  expect(await response.body()).toEqual(files[winner].buffer);
  const second = await createEvent(request);
  expect((await upload(request, second.key, 1, png)).status()).toBe(200);
  expect((await request.get(flyerUrl.replace(slug, second.slug))).status()).toBe(404);
});

test('only authorised multipart uploads with a valid revision and matching signature change a listing', async ({ request }) => {
  const listing = await createEvent(request);
  const { key } = listing;
  const path = `/api/private/events/${key}/flyer`;
  expect((await request.put(path, { multipart: { revision: 1, file: png } })).status()).toBe(401);
  expect((await agent(request, 'PUT', `events/${key}/flyer`, { revision: 1 })).status()).toBe(400);
  expect((await upload(request, randomUUID(), 1, png)).status()).toBe(404);
  expect((await upload(request, key, '1.5', png)).status()).toBe(422);
  for (const file of [
    { ...pdf, buffer: originalBytes }, { ...png, buffer: pdf.buffer },
    { ...webp, buffer: Buffer.from('RIFF1234WAVE') }, { ...png, mimeType: 'image/svg+xml' },
    { ...png, mimeType: 'image/jpeg' }, { ...png, buffer: Buffer.alloc(0) },
  ]) {
    const invalid = await upload(request, key, 1, file);
    expect(invalid.status()).toBe(422);
    expect(await invalid.json()).toMatchObject({ field: 'file' });
  }
  expect(await createEvent(request, { key })).toEqual(listing);
  expect((await request.get(`/flyers/${listing.slug}/${randomUUID()}`)).status()).toBe(404);
});

test('accepts a 10 MiB JPEG and rejects one extra byte without replacing it', async ({ request }) => {
  const { key } = await createEvent(request);
  const bytes = Buffer.alloc(10 * 1024 * 1024 + 1);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  const jpeg = { name: 'flyer.jpg', mimeType: 'image/jpeg', buffer: bytes.subarray(0, -1) };
  const first = await upload(request, key, 1, jpeg);
  expect(first.status()).toBe(200);
  const { revision, flyerUrl } = await first.json();
  const oversized = await upload(request, key, revision, { ...jpeg, buffer: bytes });
  expect(oversized.status()).toBe(413);
  // Exercise the whole-request cap too. The same client must remain usable.
  const large = Buffer.concat([bytes, Buffer.alloc(1024 * 1024)]);
  expect((await upload(request, key, revision, { ...jpeg, buffer: large })).status()).toBe(413);
  const response = await request.get(flyerUrl);
  expect(response.headers()['content-type']).toBe('image/jpeg');
  expect((await response.body()).equals(jpeg.buffer)).toBe(true);
});
