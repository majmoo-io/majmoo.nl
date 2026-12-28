import type { APIRoute } from 'astro';
import { agendaPreview, eventPreview, type Preview } from '@/server/preview';
import { renderPreview } from '@/server/preview-image';
import { byPath } from '@/server/public-events';

async function currentPreview(path: string) {
  if (path === 'agenda' || path === 'afgelopen') return agendaPreview(path === 'afgelopen');
  const [org, slug, date, extra] = path.split('/');
  if (!org || !slug || extra !== undefined) return;
  const listing = await byPath(`/${org}/${slug}`, date);
  if (!listing) return;
  // A retired address sends old link previews to the current cover.
  if (listing.historical) return { ...eventPreview(listing.event), historical: true };
  if (listing.event.publicPath === `/${path}`) return eventPreview(listing.event);
}

const covers = new Map<string, Promise<Buffer>>();

function cachedImage(preview: Preview) {
  const key = preview.imagePath;
  const cached = covers.get(key);
  if (cached) return cached;
  if (covers.size >= 32) covers.delete(covers.keys().next().value!);
  const image = renderPreview(preview).catch(error => {
    covers.delete(key);
    throw error;
  });
  covers.set(key, image);
  return image;
}

export const GET: APIRoute = async ({ params, url, request }) => {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  const path = params.path ?? '';
  // Recheck publication and the effective lesson even on a cache hit
  const preview = await currentPreview(path);
  if (preview && 'historical' in preview) {
    headers.set('Location', encodeURI(preview.imagePath));
    return new Response(null, { status: 302, headers });
  }
  if (!preview || preview.imagePath !== `/og/${path}.jpg?v=${url.searchParams.get('v')}`) {
    return new Response(null, { status: 404, headers });
  }
  const bytes = await cachedImage(preview);
  headers.set('Content-Type', 'image/jpeg');
  headers.set('Content-Length', String(bytes.length));
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(bytes), { headers });
};

export const HEAD = GET;
