import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, NoSuchKey, NotFound, PutObjectCommand, S3Client,
} from '@aws-sdk/client-s3';
import { eq } from 'drizzle-orm';
import { db } from './db.ts';
import { S3_ACCESS_KEY_ID, S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_SECRET_ACCESS_KEY } from './env.ts';
import { EventError, reviseEvent, type Receipt } from './events.ts';
import { bySlug, flyerUrl } from './public-events.ts';
import { events } from './schema.ts';

if (!S3_ENDPOINT || !S3_BUCKET || !S3_REGION || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
  throw new Error('Missing S3 configuration for flyers.');
}
const storage = new S3Client({
  endpoint: S3_ENDPOINT, region: S3_REGION, forcePathStyle: true,
  credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
});

export const maxFlyerBytes = 10 * 1024 * 1024;

function matchesSignature(type: string, bytes: Buffer) {
  switch (type) {
    case 'image/png': return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'image/jpeg': return bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
    case 'image/webp': return bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
    case 'application/pdf': return bytes.toString('latin1', 0, 5) === '%PDF-';
    default: return false;
  }
}

async function discardCandidate(key: string, version: string) {
  try {
    // A lost commit acknowledgement can leave the new version linked. Wait
    // for that transaction before deciding whether it is safe to delete.
    const [row] = await db.select({ version: events.flyerVersion }).from(events)
      .where(eq(events.key, key)).for('update');
    if (row?.version !== version) {
      await storage.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: version }));
    }
  } catch {
    console.error('Could not clean up flyer candidate', version);
  }
}

export async function attach(key: string, revision: number, file: File): Promise<Receipt & { flyerUrl: string }> {
  if (file.size > maxFlyerBytes) {
    throw new EventError(413, 'flyer_too_large', 'De flyer mag maximaal 10 MiB zijn.', 'file');
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesSignature(file.type, bytes)) {
    throw new EventError(422, 'invalid_flyer', 'Stuur een JPEG, PNG, WebP of PDF met het juiste bestandstype.', 'file');
  }

  const version = randomUUID();
  try {
    await storage.send(new PutObjectCommand({
      Bucket: S3_BUCKET, Key: version, Body: bytes, ContentType: file.type,
    }));
    const receipt = await reviseEvent(key, revision, async () => ({ flyerVersion: version, flyerType: file.type }));
    return { ...receipt, flyerUrl: flyerUrl(receipt.slug, version) };
  } catch (error) {
    await discardCandidate(key, version);
    if (error instanceof EventError) throw error;
    throw new EventError(503, 'flyer_unavailable', 'De flyer kon niet worden opgeslagen. Probeer het later opnieuw.');
  }
}

export async function serve(slug: string, version: string, method: 'GET' | 'HEAD'): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const event = await bySlug(slug);
  if (!event?.flyerType || event.flyerUrl !== flyerUrl(slug, version)) {
    return new Response(null, { status: 404, headers });
  }
  const object = { Bucket: S3_BUCKET, Key: version };
  const contentHeaders = new Headers({ ...headers, 'Content-Type': event.flyerType });
  try {
    if (method === 'HEAD') {
      const { ContentLength } = await storage.send(new HeadObjectCommand(object));
      if (ContentLength !== undefined) contentHeaders.set('Content-Length', String(ContentLength));
      return new Response(null, { headers: contentHeaders });
    }
    const { Body } = await storage.send(new GetObjectCommand(object));
    return new Response(Body!.transformToWebStream(), { headers: contentHeaders });
  } catch (error) {
    const missing = error instanceof NoSuchKey || error instanceof NotFound;
    return new Response(null, { status: missing ? 404 : 503, headers });
  }
}
