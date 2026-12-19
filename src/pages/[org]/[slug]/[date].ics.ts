import type { APIRoute } from 'astro';
import { calendarFile, googleCalendar } from '@/catalog/calendar';
import { byPath } from '@/server/public-events';

export const GET: APIRoute = async ({ params, site, url }) => {
  const { org, slug, date } = params;
  const now = new Date();
  const listing = await byPath(`/${org}/${slug}`, undefined, now);
  const event = listing?.event;
  const headers = { 'Cache-Control': 'no-store' };
  if (!event || event.message || event.expiresAt <= now) return new Response(null, { status: 404, headers });

  // Source dates stay unique even when two starts share a Dutch date.
  // A cancellation can also free a source date for a different lesson.
  const lesson = event.date === date ? event : event.following?.find(item => item.date === date);
  if (!lesson || (lesson.originalDate ?? null) !== url.searchParams.get('les')) {
    return new Response(null, { status: 404, headers });
  }
  const canonical = new URL(event.publicPath, site).href;
  if (url.searchParams.get('agenda') === 'google') {
    return new Response(null, {
      status: 302, headers: { ...headers, Location: googleCalendar(lesson, canonical) },
    });
  }
  const uid = lesson.originalDate ? `${event.slug}-${lesson.originalDate}` : event.slug;
  return new Response(calendarFile(lesson, canonical, `${uid}@majmoo.nl`), {
    headers: {
      ...headers,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="majmoo-${lesson.display.date}.ics"`,
    },
  });
};
