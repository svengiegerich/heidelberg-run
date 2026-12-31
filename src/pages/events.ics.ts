import type { APIRoute } from 'astro';
import { upcomingEvents } from '../lib/data';
import { calendar } from '../lib/ics';

export const GET: APIRoute = async () =>
  new Response(await calendar(await upcomingEvents(), 'heidelberg.run: Läufe'), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
