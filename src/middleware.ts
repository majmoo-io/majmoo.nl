import { randomUUID } from 'node:crypto';
import type { MiddlewareHandler } from 'astro';
import { DrizzleQueryError } from 'drizzle-orm';
import { reportPageview } from './server/pageviews';

export const onRequest: MiddlewareHandler = async (context, next) => {
  try {
    const response = await next();
    reportPageview(context, response);
    return response;
  } catch (error) {
    // Drizzle includes SQL and search terms in the stack Astro would log.
    if (!(error instanceof DrizzleQueryError)) throw error;
    console.error('Public request failed', { requestId: randomUUID(), category: 'database' });
    return new Response('De agenda is tijdelijk niet beschikbaar.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
