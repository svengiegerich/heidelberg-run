import { DISTANCE_TAGS, getTags, sortTags, type Ev } from './data';
import { addDays } from './dates';
import { SITE } from './site';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');

/** Fold lines longer than 75 octets as required by RFC 5545. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 74) {
      out.push(cur);
      cur = ' ' + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

/** Venue plus town, so calendar apps can open it in maps. Falls back to the town if the venue is not a plain place. */
function place(e: Ev): string | undefined {
  const { meeting_point, location } = e.data;
  const venue = meeting_point?.match(/^(?:Start\/Ziel|Veranstaltungsort|Treffpunkt): (.+)$/)?.[1];
  if (!venue || /\bUhr\b|Ziel:/.test(venue)) return location;
  return !location || venue.includes(location) ? venue : `${venue}, ${location}`;
}

/** Plain text: race facts first, then the links, last a reminder of where the entry came from. */
function details(e: Ev, tagNames: Map<string, string>): string {
  const d = e.data;
  const distances = sortTags(d.tags.filter((t) => DISTANCE_TAGS.includes(t))).map((t) => tagNames.get(t) ?? t);
  const facts = [
    d.notice && `Hinweis: ${d.notice}`,
    distances.join(', '),
    d.description,
    d.meeting_point,
  ];
  const links = [
    `Zur Veranstaltung: ${d.url}`,
    `Aktueller Stand und weitere Läufe: ${SITE.url}/${e.path}`,
  ];
  const origin = `Aus dem Laufkalender von ${SITE.name}: Laufen in und um Heidelberg`;
  return [facts, links, [origin]]
    .map((block) => block.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n');
}

export async function calendar(evs: Ev[], name: string): Promise<string> {
  const tagNames = new Map([...(await getTags())].map(([id, t]) => [id, t.name]));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//heidelberg.run//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(name)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    `X-WR-CALDESC:${esc(`Läufe in Heidelberg und Umgebung, ${SITE.url}`)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D', // Outlook's name for the refresh interval
  ];
  for (const e of evs) {
    const where = place(e);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@heidelberg.run`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(e.start)}`,
      `DTEND;VALUE=DATE:${day(addDays(e.end, 1))}`,
      `SUMMARY:${esc((e.cancelled ? 'ABGESAGT: ' : '') + e.data.name)}`,
      ...(where ? [`LOCATION:${esc(where)}`] : []),
      ...(e.data.coords ? [`GEO:${e.data.coords[0]};${e.data.coords[1]}`] : []),
      `DESCRIPTION:${esc(details(e, tagNames))}`,
      `URL:${SITE.url}/${e.path}`,
      'TRANSP:TRANSPARENT', // all-day entry must not mark the whole day as busy
      ...(e.cancelled ? ['STATUS:CANCELLED'] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
