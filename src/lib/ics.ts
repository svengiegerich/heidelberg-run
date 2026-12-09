import type { Ev } from './data';
import { addDays } from './dates';
import { SITE } from './site';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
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

export function calendar(evs: Ev[], name: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//heidelberg.run//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(name)}`,
    'X-WR-TIMEZONE:Europe/Berlin',
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
  ];
  for (const e of evs) {
    const url = `${SITE.url}/${e.path}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@heidelberg.run`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(e.start)}`,
      `DTEND;VALUE=DATE:${day(addDays(e.end, 1))}`,
      `SUMMARY:${esc((e.cancelled ? 'ABGESAGT: ' : '') + e.data.name)}`,
      ...(e.data.location ? [`LOCATION:${esc(e.data.location)}`] : []),
      ...(e.data.coords ? [`GEO:${e.data.coords[0]};${e.data.coords[1]}`] : []),
      `DESCRIPTION:${esc([e.data.description, e.data.url, url].filter(Boolean).join('\n'))}`,
      `URL:${url}`,
      ...(e.cancelled ? ['STATUS:CANCELLED'] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
