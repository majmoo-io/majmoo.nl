import { once } from 'node:events';
import { Agent, createServer, IncomingMessage, request as send } from 'node:http';
import { Socket, type AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import node from '@astrojs/node';
import type { APIContext } from 'astro';
import { createRequest, writeResponse } from 'astro/app/node';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, expect, it, vi } from 'vitest';
import * as events from '@/pages/api/private/events/[...key]';
import { PUT } from '@/pages/api/private/events/[key]/flyer';
import * as organisations from '@/pages/api/private/organisations/[...id]';
import * as speakers from '@/pages/api/private/speakers/[...id]';
import { privateRoute } from '@/server/private';

vi.mock('@astrojs/node', { spy: true });
vi.mock('@/server/env', () => ({ PUBLISH_TOKEN: 'unit-token', SITE_ORIGIN: 'https://example.test' }));
vi.mock('@/server/db', async () => ({ db: (await import('drizzle-orm/postgres-js')).drizzle.mock() }));
vi.mock('@/server/flyers', () => ({
  maxFlyerBytes: 10 * 1024 * 1024,
  attach: (_key: string, _revision: number, file: File) => ({ size: file.size }),
}));

afterEach(() => vi.restoreAllMocks());

const MiB = 1024 * 1024;
const authorization = 'Bearer unit-token';
const jsonRoutes = [['events', events.POST], ['speakers', speakers.POST]] as const;
await import('../astro.config.mjs');
const { bodySizeLimit } = vi.mocked(node).mock.calls[0][0];

function context(request: Request, params: Record<string, string> = {}) {
  return { request, params, url: new URL(request.url) } as APIContext;
}

function json(body: BodyInit, headers: Record<string, string> = {}, method = 'POST') {
  const init = { method, body, duplex: 'half' as const, headers: { authorization, 'content-type': 'application/json', ...headers } };
  return new Request('https://example.test/api/private/events?q=private-search', init);
}

it('logs only a fresh internal ID and an allowlisted category for unexpected failures', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const cause = Object.assign(new Error('postgres://user:password@localhost'), { code: 'private-code' });
  const query = new DrizzleQueryError('insert into speakers values ($1)', ['private-name'], cause);
  for (const error of [query, cause]) {
    const handler = privateRoute(() => { throw error; });
    const response = await handler(context(json('{}', { 'x-request-id': 'untrusted' })));
    expect(response.status).toBe(500);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ code: 'internal_error', message: 'Het verzoek kon niet worden verwerkt.' });
  }
  const requestId = expect.stringMatching(/^[0-9a-f-]{36}$/);
  expect(log.mock.calls).toEqual([
    ['Private API request failed', { requestId, category: 'database' }],
    ['Private API request failed', { requestId, category: 'unexpected' }],
  ]);
  expect(log.mock.calls[0][1].requestId).not.toBe(log.mock.calls[1][1].requestId);
});

it('challenges an unauthorised request before checking size or parsing JSON', async () => {
  const request = json('{', { authorization: 'Bearer wrong', 'content-length': String(MiB + 1) });
  const response = await events.POST(context(request));
  expect(response.status).toBe(401);
  expect(response.headers.get('www-authenticate')).toBe('Bearer');
  expect(request.bodyUsed).toBe(false);
});

async function expectTooLarge(response: Response) {
  expect(response.status).toBe(413);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ code: 'json_too_large', message: 'De JSON mag maximaal 1 MiB zijn.' });
}

it.each([
  ['POST', 'events', events.POST, {}],
  ['PATCH', 'events', events.PATCH, { key: 'lesson' }],
  ['DELETE', 'events', events.DELETE, { key: 'lesson' }],
  ['POST', 'speakers', speakers.POST, {}],
  ['PATCH', 'organisations', organisations.PATCH, { id: '00ec04f4-4d68-4f4a-af8f-0e91f860d766' }],
] as const)('rejects oversized %s %s without reading a declared body', async (method, _, route, params) => {
  const request = json('{}'.padEnd(MiB + 1), { 'content-length': String(MiB + 1) }, method);
  await expectTooLarge(await route(context(request, params)));
  expect(request.bodyUsed).toBe(false);
});

it.each(jsonRoutes)('%s rejects streamed bytes before EOF with missing or understated Content-Length', async (_, route) => {
  for (const length of [undefined, '2']) {
    let finish!: () => void;
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(Buffer.alloc(MiB - 3, 32));
        controller.enqueue(Buffer.from('"é"'));
        finish = () => {
          controller.enqueue(Buffer.from(' '));
          controller.close();
        };
      },
    });
    const request = json(body);
    if (length) request.headers.set('content-length', length);
    const response = await route(context(request));
    expect(response.status).toBe(413);
    const reader = response.body!.getReader();
    const { value } = await reader.read();
    expect(value?.byteLength).toBe(Number(response.headers.get('content-length')));
    expect(JSON.parse(new TextDecoder().decode(value)).code).toBe('json_too_large');
    finish();
    expect((await reader.read()).done).toBe(true);
  }
});

it.each(jsonRoutes)('%s validates exactly 1 MiB and rejects malformed JSON', async (_, route) => {
  const valid = await route(context(json('{}'.padEnd(MiB))));
  expect(valid.status).toBe(422);
  const malformed = await route(context(json('{')));
  expect(malformed.status).toBe(400);
  expect(malformed.headers.get('cache-control')).toBe('no-store');
  expect(await malformed.json()).toEqual({ code: 'invalid_json', message: 'Stuur geldige JSON.' });
});

it('bounds the Node request while allowing a 10 MiB flyer with 64 KiB of multipart framing', async () => {
  expect(bodySizeLimit).toBeLessThanOrEqual(16 * MiB);
  const incoming = new IncomingMessage(new Socket());
  incoming.method = 'PUT';
  incoming.url = '/api/private/events/lesson/flyer';
  incoming.headers = { authorization, 'content-type': 'multipart/form-data; boundary=b' };
  const start = '--b\r\nContent-Disposition: form-data; name="padding"\r\n\r\n';
  const revision = '\r\n--b\r\nContent-Disposition: form-data; name="revision"\r\n\r\n1';
  const file = '\r\n--b\r\nContent-Disposition: form-data; name="file"; filename="flyer.jpg"\r\nContent-Type: image/jpeg\r\n\r\n';
  const end = '\r\n--b--\r\n';
  incoming.push(start.padEnd(64 * 1024 - revision.length - file.length - end.length) + revision + file);
  incoming.push(Buffer.alloc(10 * MiB));
  incoming.push(end);
  incoming.push(null);
  const response = await PUT(context(createRequest(incoming, { bodySizeLimit }), { key: 'lesson' }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ size: 10 * MiB });
});

it.each(['POST', 'PUT'])('%s returns 413 and leaves the client usable beyond the adapter limit', async method => {
  const agent = new Agent({ keepAlive: true, maxSockets: 1 });
  const server = createServer(async (req, res) => {
    if (req.method === 'GET') return res.end('ok');
    const request = createRequest(req, { bodySizeLimit });
    const response = method === 'POST'
      ? await events.POST(context(request))
      : await PUT(context(request, { key: 'lesson' }));
    await writeResponse(response, res);
  });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const options = { host: '127.0.0.1', port, agent, signal: AbortSignal.timeout(2000) };
    const contentType = method === 'POST' ? 'application/json' : 'multipart/form-data; boundary=b';
    const upload = send({ ...options, method, headers: { authorization, 'content-type': contentType } });
    // Node can still be writing the refused upload after receiving the complete 413.
    const first = new Promise<{ response: IncomingMessage; data: string }>((resolve, reject) => {
      upload.on('error', reject);
      upload.once('response', response => {
        text(response).then(data => resolve({ response, data }), reject);
      });
    });
    upload.write(Buffer.alloc(bodySizeLimit!));
    upload.end(Buffer.alloc(MiB));
    const { response: rejected, data } = await first;
    expect(rejected.statusCode).toBe(413);
    expect(rejected.headers.connection).toBe('close');
    expect(rejected.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(data).code).toBe(method === 'POST' ? 'json_too_large' : 'flyer_too_large');

    const next = send(options);
    const second = once(next, 'response');
    next.end();
    const [success] = await second as [IncomingMessage];
    expect(await text(success)).toBe('ok');
  } finally {
    agent.destroy();
    server.close();
    server.closeAllConnections();
  }
});
