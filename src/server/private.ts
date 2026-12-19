import { randomUUID, timingSafeEqual } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import type { APIRoute } from 'astro';
import { DrizzleQueryError } from 'drizzle-orm';
import { PUBLISH_TOKEN } from './env.ts';

export function privateError(status: number, code: string, message: string, field?: string) {
  return Response.json({ code, field, message }, { status });
}

export async function readPrivateJson(request: Request): Promise<unknown> {
  const limit = 1024 * 1024;
  const tooLarge = () => privateError(413, 'json_too_large', 'De JSON mag maximaal 1 MiB zijn.');
  const invalid = () => privateError(400, 'invalid_json', 'Stuur geldige JSON.');
  if (Number(request.headers.get('content-length')) > limit) return tooLarge();
  if (!request.body) return invalid();

  const decoder = new TextDecoder();
  let received = 0;
  let text = '';
  try {
    // Cancelling Node's incoming stream can close the socket before the 413 is sent.
    for await (const chunk of request.body.values({ preventCancel: true })) {
      received += chunk.byteLength;
      if (received > limit) return tooLarge();
      text += decoder.decode(chunk, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return invalid();
  }
}

function authorised(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!PUBLISH_TOKEN || !token) return false;
  const provided = Buffer.from(token);
  const expected = Buffer.from(PUBLISH_TOKEN);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

async function closeAfterDrain(input: ReadableStream<Uint8Array>, response: Response) {
  // Send a complete 413 immediately, but don't end the socket mid-write. The
  // adapter can interrupt the drain at its own limit, so reuse isn't safe.
  const bytes = await response.bytes();
  response.headers.set('Connection', 'close');
  response.headers.set('Content-Length', String(bytes.byteLength));
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
    },
    async pull(controller) {
      // Give socket I/O a turn even when the remaining chunks are already buffered.
      const discard = new WritableStream({ write: () => setImmediate() });
      await input.pipeTo(discard).catch(() => {});
      controller.close();
    },
  });
  return new Response(body, response);
}

export function privateRoute(handler: APIRoute): APIRoute {
  return async context => {
    let response: Response;
    if (!authorised(context.request)) {
      response = privateError(401, 'unauthorized', 'Een geldig toegangstoken is vereist.');
      response.headers.set('WWW-Authenticate', 'Bearer');
    } else {
      try {
        response = await handler(context);
      } catch (error) {
        const category = error instanceof DrizzleQueryError ? 'database' : 'unexpected';
        console.error('Private API request failed', { requestId: randomUUID(), category });
        response = privateError(500, 'internal_error', 'Het verzoek kon niet worden verwerkt.');
      }
    }
    response.headers.set('Cache-Control', 'no-store');
    if (response.status === 413 && context.request.bodyUsed && context.request.body) {
      return closeAfterDrain(context.request.body, response);
    }
    return response;
  };
}
