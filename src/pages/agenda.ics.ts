import type { APIRoute } from 'astro';
import { subscriptionCalendar } from '@/catalog/calendar';
import { subscriptionEntries } from '@/server/public-events';

export const GET: APIRoute = async ({ site }) => {
  const now = new Date();
  const entries = await subscriptionEntries(now);
  return new Response(subscriptionCalendar(entries, site!, now), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
