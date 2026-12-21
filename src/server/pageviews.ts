import type { APIContext } from 'astro';

export const optOutCookie = 'majmoo_opt_out';
const hostname = 'majmoo.nl';
const website = '6933ccde-a712-48c4-905c-137de5950f42';
const nonPage = /^\/(?:api|private|flyers|og|_astro)(?:\/|$)|\.ics$/i;
const automated = /bot\b|crawler|spider|preview|facebookexternalhit|whatsapp|slackbot|linkedinbot|discordbot|telegrambot|googleother|google-inspectiontool|fetcher|monitor|uptime/i;
let pending = 0;

export function reportingEnabled(request: Request) {
  const host = request.headers.get('host')?.toLowerCase();
  return process.env.UMAMI_ENABLED === 'true' && process.env.SITE_ORIGIN === `https://${hostname}` &&
    (host === hostname || host === `${hostname}:443`);
}

function isNavigation(headers: Headers) {
  const destination = headers.get('sec-fetch-dest');
  if (destination && destination !== 'document') return false;
  if (automated.test(headers.get('user-agent') ?? '')) return false;
  return !['purpose', 'sec-purpose', 'x-moz'].some(key => /prefetch|prerender/i.test(headers.get(key) ?? ''));
}

export function reportPageview(context: APIContext, response: Response) {
  const { request, locals, routePattern } = context;
  // Astro.rewrite runs middleware again with shared locals. The destination finishes first.
  if (locals.pageviewHandled) return;
  locals.pageviewHandled = true;
  if (request.method !== 'GET' || response.status !== 200 || pending >= 16 ||
      !reportingEnabled(request) || !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') ?? '') ||
      context.cookies.get(optOutCookie)?.value === '1' || !isNavigation(request.headers)) return;

  // A published organiser can be named "og" or "private". Classify the matched route.
  if (nonPage.test(routePattern)) return;
  const path = locals.pageviewPath ?? routePattern;
  if (!path || !path.startsWith('/') || path.startsWith('//')) return;
  void send(path.split(/[?#]/, 1)[0]);
}

async function send(url: string) {
  pending++;
  try {
    const endpoint = process.env.UMAMI_RELAY === 'true'
      ? 'http://majmoo-umami.majmoo-nl.svc.cluster.local:8080/api/send'
      : 'https://gateway.umami.is/api/send';
    const response = await fetch(endpoint, {
      method: 'POST',
      // Umami's collector classifies a bare product/version as automated traffic.
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Majmoo/1.0 (pageviews; majmoo.nl)' },
      body: JSON.stringify({ type: 'event', payload: { hostname, website, url } }),
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
    await response.body?.cancel();
  } catch {
    // Drop failed reports without retrying or logging visitor activity.
  } finally {
    pending--;
  }
}
