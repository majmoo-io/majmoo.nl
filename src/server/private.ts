import { timingSafeEqual } from 'node:crypto';
import type { APIRoute } from 'astro';
import { PUBLISH_TOKEN } from './env.ts';

export function privateError(status: number, code: string, message: string, field?: string) {
  return Response.json({ code, field, message }, { status });
}

function authorised(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!PUBLISH_TOKEN || !token) return false;
  const provided = Buffer.from(token);
  const expected = Buffer.from(PUBLISH_TOKEN);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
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
        console.error('Private API request failed', error);
        response = privateError(500, 'internal_error', 'Het verzoek kon niet worden verwerkt.');
      }
    }
    response.headers.set('Cache-Control', 'no-store');
    return response;
  };
}
