import { randomUUID } from 'node:crypto';
import { expect, test, type APIResponse } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { db } from '../src/server/db';
import { speakers } from '../src/server/schema';
import { agent } from './agent';

async function expectError(response: APIResponse, status: number) {
  expect(response.status()).toBe(status);
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(await response.json()).toMatchObject({
    code: expect.any(String),
    message: expect.any(String),
  });
}

test('private references', async ({ request }) => {
  const name = `Spreker ${randomUUID()}`;
  const path = '/api/private/speakers';
  await expectError(await request.get(path), 401);
  await expectError(await request.post(path, { data: { name } }), 401);
  await expectError(await request.patch('/api/private/organisations/bad-id', {
    headers: { Authorization: 'Bearer invalid' },
    data: '{',
  }), 401);

  const search = await agent(request, 'GET', `speakers?q=${encodeURIComponent(name)}`);
  expect(search.status()).toBe(200);
  expect(search.headers()['cache-control']).toBe('no-store');
  expect(await search.json()).toEqual([]);
});

test('ambiguous alias', async ({ request }) => {
  const alias = `Docent-${randomUUID()}`;
  async function create(name: string) {
    const response = await agent(request, 'POST', 'speakers', { name, aliases: [alias] });
    expect(response.status()).toBe(201);
    expect(response.headers()['cache-control']).toBe('no-store');
    return response.json();
  }
  const a = await create('A. Ali');
  const b = await create('B. Ali');
  expect(a.id).not.toBe(b.id);
  const response = await agent(request, 'GET', `speakers?q=${alias.toUpperCase()}`);
  const matches: { id: string }[] = await response.json();
  expect(matches.map(x => x.id).sort()).toEqual([a.id, b.id].sort());

  // The worker's plain Node client must see writes from the test server.
  expect(await db.select().from(speakers).where(eq(speakers.id, a.id))).toEqual([a]);
});

test('name and alias searches treat wildcards literally after editing a speaker', async ({ request }) => {
  const suffix = randomUUID();
  const created = await agent(request, 'POST', 'speakers', { name: `Axx${suffix}` });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const update = await agent(request, 'PATCH', `speakers/${id}`, { aliases: [`Bxx${suffix}`] });
  expect(update.status()).toBe(200);
  expect(await update.json()).toEqual({ id, name: `Axx${suffix}`, aliases: [`Bxx${suffix}`] });
  for (const prefix of ['A', 'B']) {
    const literal = await agent(request, 'GET', `speakers?q=${encodeURIComponent(`${prefix}%_${suffix}`)}`);
    expect(await literal.json()).toEqual([]);
    const partial = await agent(request, 'GET', `speakers?q=${prefix.toLowerCase()}xx${suffix.slice(0, 20)}`);
    expect(await partial.json()).toEqual([expect.objectContaining({ id })]);
  }
});

test('organisation address is optional and editable without changing its link', async ({ request }) => {
  const alias = randomUUID();
  const created = await agent(request, 'POST', 'organisations', { name: `Centrum ${alias}`, aliases: [alias] });
  expect(created.status()).toBe(201);
  const org = await created.json();
  const { id, slug } = org;
  expect(org).toMatchObject({ slug: `centrum-${alias}`, address: null, postalCode: null, city: null });
  const patch = (data: object) => agent(request, 'PATCH', `organisations/${id}`, data);
  expect(await (await patch({ city: 'Leiden' })).json()).toMatchObject({ address: null, city: 'Leiden' });
  expect(await (await patch({ name: 'Nieuw', address: 'Singel 11', postalCode: '2311 AB' })).json())
    .toMatchObject({ id, slug, city: 'Leiden', address: 'Singel 11', postalCode: '2311 AB' });
  await expectError(await patch({ slug: 'anders' }), 422);
  expect((await patch({ city: null, address: null, postalCode: null })).ok()).toBe(true);
  const search = await agent(request, 'GET', `organisations?q=${alias}`);
  expect(await search.json()).toEqual([{ ...org, name: 'Nieuw' }]);
});

test('organisation socials require labelled HTTPS links and can be replaced or cleared', async ({ request }) => {
  const name = `Centrum ${randomUUID()}`;
  const socials = [{ label: 'YouTube', url: 'https://www.youtube.com/@voorbeeld' }];
  const created = await agent(request, 'POST', 'organisations', { name, socials });
  expect(created.status()).toBe(201);
  const org = await created.json();
  expect(org.socials).toEqual(socials);
  const patch = (data: object) => agent(request, 'PATCH', `organisations/${org.id}`, data);
  for (const url of ['javascript:alert(1)', '//example.org', 'http://example.org', 'https://name:pass@example.org']) {
    const response = await patch({ socials: [{ label: 'Profiel', url }] });
    await expectError(response, 422);
    expect(await response.json()).toMatchObject({ field: 'socials.0.url' });
  }
  await expectError(await patch({ socials: [{ label: ' ', url: socials[0].url }] }), 422);
  expect(await (await patch({ city: 'Leiden' })).json()).toMatchObject({ socials });
  const links = [{ label: 'Instagram', url: 'https://www.instagram.com/voorbeeld/' }];
  expect((await patch({ socials: links })).status()).toBe(200);
  const found = await agent(request, 'GET', `organisations?q=${encodeURIComponent(name)}`);
  expect(await found.json()).toMatchObject([{ socials: links }]);
  expect(await (await patch({ socials: [] })).json()).toMatchObject({ socials: [] });
});

test('malformed HTTPS social links return a field error on create and edit', async ({ request }) => {
  const socials = [{ label: 'Site', url: 'https://example.org:invalid/' }];
  const created = await agent(request, 'POST', 'organisations', { name: 'De Bron' });
  const { id } = await created.json();
  for (const response of [
    await agent(request, 'POST', 'organisations', { name: 'De Bron', socials }),
    await agent(request, 'PATCH', `organisations/${id}`, { socials }),
  ]) {
    await expectError(response, 422);
    expect(await response.json()).toMatchObject({ field: 'socials.0.url' });
  }
});

test('same-name organisations receive distinct permanent slugs under contention', async ({ request }) => {
  const suffix = randomUUID();
  const create = () => agent(request, 'POST', 'organisations', { name: `Één ${suffix}` });
  const responses = await Promise.all([create(), create()]);
  const records = await Promise.all(responses.map(r => r.json()));
  expect(records.map(r => r.slug).sort()).toEqual([`een-${suffix}`, `een-${suffix}-2`]);
  expect(records[0].id).not.toBe(records[1].id);
  expect((await agent(request, 'GET', 'places')).status()).toBe(404);
});

test('malformed, invalid and missing references have distinct errors', async ({ request }) => {
  await expectError(await agent(request, 'POST', 'speakers', '{'), 400);
  await expectError(await agent(request, 'PATCH', 'speakers/bad-id', { name: 'Ali' }), 400);
  await expectError(await agent(request, 'PATCH', `organisations/${randomUUID()}`, { city: 'Leiden' }), 404);
  const blank = await agent(request, 'POST', 'speakers', { name: '  ' });
  await expectError(blank, 422);
  expect(await blank.json()).toMatchObject({ field: 'name' });
  await expectError(await agent(request, 'POST', 'speakers', { name: 'Ali', aliases: [42] }), 422);
  await expectError(await agent(request, 'POST', 'organisations', { name: 'X', venue: true }), 422);
  await expectError(await agent(request, 'PATCH', `speakers/${randomUUID()}`, { id: randomUUID() }), 422);
});
