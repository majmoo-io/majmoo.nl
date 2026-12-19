import type { APIRoute } from 'astro';
import { eventFields } from '@/catalog/event';
import { EventError } from '@/server/events';
import { attach, maxFlyerBytes } from '@/server/flyers';
import { privateError, privateRoute } from '@/server/private';

async function readUpload(request: Request) {
  const contentType = request.headers.get('content-type') ?? '';
  if (!request.body || !/^multipart\/form-data;/i.test(contentType)) {
    return privateError(400, 'invalid_multipart', 'Stuur een multipart/form-data-verzoek.');
  }

  // Bound buffering even for chunked uploads, allowing room for multipart framing.
  const limit = maxFlyerBytes + 64 * 1024;
  let received = 0;
  const body = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      received += chunk.byteLength;
      // Drain excess bytes without buffering them so Node can reuse the connection.
      if (received <= limit) controller.enqueue(chunk);
    },
    flush() {
      if (received > limit) throw new Error('Upload too large');
    },
  }));
  try {
    return await new Response(body, { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    if (received > limit) return privateError(413, 'flyer_too_large', 'De flyer mag maximaal 10 MiB zijn.', 'file');
    return privateError(400, 'invalid_multipart', 'Stuur een geldig multipart/form-data-verzoek.');
  }
}

export const PUT: APIRoute = privateRoute(async ({ request, params }) => {
  const key = eventFields.shape.key.safeParse(params.key);
  if (!key.success) return privateError(400, 'invalid_key', 'Gebruik een geldige sleutel.', 'key');
  const form = await readUpload(request);
  if (form instanceof Response) return form;

  const revision = form.get('revision');
  if (form.getAll('revision').length !== 1 || typeof revision !== 'string' ||
      !/^[1-9]\d*$/.test(revision) || !Number.isSafeInteger(Number(revision))) {
    return privateError(422, 'invalid_revision', 'Geef de huidige revisie op als positief geheel getal.', 'revision');
  }
  const file = form.get('file');
  if (form.getAll('file').length !== 1 || !(file instanceof File)) {
    return privateError(422, 'invalid_flyer', 'Stuur precies één bestand.', 'file');
  }
  try {
    return Response.json(await attach(key.data, Number(revision), file));
  } catch (error) {
    if (error instanceof EventError) return privateError(error.status, error.code, error.message, error.field);
    throw error;
  }
});
