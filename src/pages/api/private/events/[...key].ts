import type { APIRoute } from 'astro';
import { z } from 'zod';
import { eventFields, eventInput } from '@/catalog/event';
import { correct, eventChanges, EventError, findEvents, publish, withdraw } from '@/server/events';
import { privateError, privateRoute, readPrivateJson } from '@/server/private';

const revisionBody = z.strictObject({ revision: z.int().positive() });
const withdrawalBody = revisionBody.extend({ cancelled: z.literal(true).optional() });
const correctionBody = revisionBody.extend({ changes: eventChanges });
const dutch = { error: z.locales.nl().localeError };

function eventRoute(handler: APIRoute): APIRoute {
  return privateRoute(async context => {
    try {
      return await handler(context);
    } catch (error) {
      if (error instanceof EventError) return privateError(error.status, error.code, error.message, error.field);
      if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        const field = issue.code === 'unrecognized_keys' ? issue.keys[0] : issue.path.join('.');
        return privateError(422, 'invalid_event', issue.message, field || undefined);
      }
      throw error;
    }
  });
}

function pathKey(key?: string) {
  const result = eventFields.shape.key.safeParse(key);
  if (!result.success) throw new EventError(400, 'invalid_key', 'Gebruik een geldige sleutel.', 'key');
  return result.data;
}

export const GET = eventRoute(async ({ params, url }) => {
  if (params.key) return privateError(404, 'not_found', 'Onbekend zoekpad.');
  const title = url.searchParams.get('title') ?? undefined;
  const date = url.searchParams.get('date') ?? undefined;
  const status = z.enum(['active', 'awaiting_confirmation', 'stopped', 'ended'])
    .optional().parse(url.searchParams.get('seriesStatus') ?? undefined, dutch);
  return Response.json(await findEvents(title, date, status));
});

export const POST = eventRoute(async ({ params, request }) => {
  if (params.key) return privateError(404, 'not_found', 'Onbekend publicatiepad.');
  const body = await readPrivateJson(request);
  if (body instanceof Response) return body;
  const input = eventInput.parse(body, dutch);
  return Response.json(await publish(input));
});

export const PATCH = eventRoute(async ({ params, request }) => {
  const key = pathKey(params.key);
  const body = await readPrivateJson(request);
  if (body instanceof Response) return body;
  const { revision, changes } = correctionBody.parse(body, dutch);
  return Response.json(await correct(key, revision, changes));
});

export const DELETE = eventRoute(async ({ params, request }) => {
  const key = pathKey(params.key);
  const body = await readPrivateJson(request);
  if (body instanceof Response) return body;
  const { revision, cancelled } = withdrawalBody.parse(body, dutch);
  return Response.json(await withdraw(key, revision, cancelled));
});
