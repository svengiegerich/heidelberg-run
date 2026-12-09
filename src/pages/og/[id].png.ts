import type { APIRoute } from 'astro';
import { getEvents, getTags, DISTANCE_TAGS, type Ev } from '../../lib/data';
import { formatRange } from '../../lib/dates';
import { ogImage } from '../../lib/og';

export async function getStaticPaths() {
  const evs = await getEvents();
  return [
    { params: { id: 'default' }, props: { e: undefined } },
    ...evs.filter((e) => e.data.status !== 'obsolete' && e.data.status !== 'temp').map((e) => ({ params: { id: e.id }, props: { e } })),
  ];
}

export const GET: APIRoute<{ e?: Ev }> = async ({ props }) => {
  const { e } = props;
  let png: Buffer;
  if (!e) {
    png = await ogImage('Laufen in & um Heidelberg', ['Läufe, Lauftreffs und Serien', 'in der Rhein-Neckar-Region']);
  } else {
    const tags = await getTags();
    const dist = e.data.tags.filter((t) => DISTANCE_TAGS.includes(t)).map((t) => tags.get(t)?.name ?? t);
    png = await ogImage(e.data.name, [
      `${e.cancelled ? 'Abgesagt: ' : ''}${formatRange(e.start, e.end)}`,
      [e.data.location, dist.join(', ')].filter(Boolean).join(' · '),
    ]);
  }
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
