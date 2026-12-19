import type { APIRoute } from 'astro';
import { serve } from '@/server/flyers';

export const GET: APIRoute = ({ params }) => serve(params.slug!, params.version!, 'GET');
export const HEAD: APIRoute = ({ params }) => serve(params.slug!, params.version!, 'HEAD');
