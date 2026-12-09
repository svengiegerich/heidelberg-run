import type { APIRoute } from 'astro';
import { upcomingEvents, getGroups } from '../lib/data';
import { formatLong } from '../lib/dates';
import { SITE } from '../lib/site';

export const GET: APIRoute = async () => {
  const evs = await upcomingEvents();
  const groups = await getGroups();
  const lines = [
    '# heidelberg.run',
    '',
    '> Laufkalender für Heidelberg und Umgebung (ca. 50 km): kommende Laufveranstaltungen, Lauftreffs und Laufserien. Termine werden nur eingetragen, wenn der Veranstalter sie bestätigt.',
    '',
    `Kalender-Abo (iCal): ${SITE.url}/events.ics`,
    '',
    '## Kommende Läufe',
    '',
    ...evs.map((e) => `- [${e.data.name}](${SITE.url}/${e.path}): ${formatLong(e.start)}, ${e.data.location ?? ''}${e.cancelled ? ' (abgesagt)' : ''}`),
    '',
    '## Lauftreffs',
    '',
    ...groups.map((g) => `- [${g.data.name}](${SITE.url}/${g.path}): ${g.data.schedule ?? ''}, ${g.data.location ?? ''}`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
