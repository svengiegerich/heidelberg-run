import type { APIRoute } from 'astro';
import { getEvents, type Ev } from '../../lib/data';
import { calendar } from '../../lib/ics';

export async function getStaticPaths() {
  const evs = await getEvents();
  return evs.filter((e) => !e.isPast).map((e) => ({ params: { slug: e.id }, props: { e } }));
}

export const GET: APIRoute = async ({ props }) => {
  const e = props.e as Ev;
  return new Response(await calendar([e], e.data.name), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
