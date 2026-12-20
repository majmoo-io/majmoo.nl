import type { APIRoute } from 'astro';
import { subscriptionCalendar } from '@/catalog/calendar';
import { subscriptionEntries } from '@/server/public-events';

export const GET: APIRoute = async ({ site }) => {
  const entries = await subscriptionEntries(new Date());
  return new Response(subscriptionCalendar(entries, site!), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
