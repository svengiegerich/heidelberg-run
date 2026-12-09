const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/** Parse YYYY-MM-DD as a UTC date (calendar day, no time zone shifts). */
export function parseIso(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Today's calendar date in Heidelberg, as UTC midnight. BUILD_DATE=YYYY-MM-DD overrides (tests). */
export function today(): Date {
  const override = process.env.BUILD_DATE;
  if (override) return parseIso(override);
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
  return parseIso(s);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "Sonntag, 25.04.2027" */
export function formatLong(d: Date): string {
  return `${WEEKDAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

/** "So, 25.04." */
export function formatShort(d: Date): string {
  return `${WEEKDAYS_SHORT[d.getUTCDay()]}, ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.`;
}

/** "25. April" or "17.–18. Juli" or "30. April – 2. Mai" (for page titles) */
export function formatTitleDate(start: Date, end?: Date): string {
  const day = (d: Date) => `${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`;
  if (!end || iso(end) === iso(start)) return day(start);
  if (end.getUTCMonth() === start.getUTCMonth()) return `${start.getUTCDate()}.–${day(end)}`;
  return `${day(start)} – ${day(end)}`;
}

export function formatRange(start: Date, end?: Date): string {
  if (!end || iso(end) === iso(start)) return formatLong(start);
  return `${formatLong(start)} bis ${formatLong(end)}`;
}

export function weekdayShort(d: Date): string {
  return WEEKDAYS_SHORT[d.getUTCDay()];
}
export function monthShort(d: Date): string {
  return MONTHS_SHORT[d.getUTCMonth()];
}
export function monthLabel(d: Date): string {
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
