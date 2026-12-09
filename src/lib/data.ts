import { getCollection, type CollectionEntry } from 'astro:content';
import { addDays, iso, parseIso, today } from './dates';
import { fromCenter, distanceKm } from './geo';

type EventData = CollectionEntry<'events'>['data'];
type ListingData = Omit<CollectionEntry<'groups'>['data'], 'kind'> & { kind?: 'verein' | 'community' | 'runclub' | 'parkrun' | 'shop' | 'diagnostik' };

export interface Ev {
  id: string;
  data: EventData;
  start: Date;
  end: Date;
  year: number;
  /** URL path without leading slash, e.g. "event/bahnstadtlauf/" or "event/2026-bahnstadtlauf.html" */
  path: string;
  /** legacy per-year path; differs from `path` for the current event of a series */
  yearPath: string;
  isPast: boolean;
  isCurrent: boolean;
  cancelled: boolean;
  dist?: { km: number; dir: string };
  siblings: Ev[];
}

export interface Listing {
  id: string;
  kind: 'group' | 'shop';
  data: ListingData;
  path: string;
  dist?: { km: number; dir: string };
}

let cache: Promise<Ev[]> | undefined;

/** All published events (no temp/obsolete), sorted by date ascending. */
export function getEvents(): Promise<Ev[]> {
  cache ??= loadEvents();
  return cache;
}

async function loadEvents(): Promise<Ev[]> {
  const t = today();
  const entries = await getCollection('events', (e) => e.data.status !== 'temp' && e.data.status !== 'obsolete');
  const evs: Ev[] = entries.map((e) => {
    const start = parseIso(e.data.date!);
    const end = e.data.date_end ? parseIso(e.data.date_end) : start;
    const yearPath = `event/${e.id}.html`;
    return {
      id: e.id,
      data: e.data,
      start,
      end,
      year: start.getUTCFullYear(),
      path: yearPath,
      yearPath,
      isPast: end < t,
      isCurrent: false,
      cancelled: e.data.status === 'abgesagt',
      dist: fromCenter(e.data.coords),
      siblings: [],
    };
  });
  evs.sort((a, b) => a.start.getTime() - b.start.getTime() || a.data.name.localeCompare(b.data.name, 'de'));

  // Events sharing a `key` are editions of the same race. The "current" edition gets the stable URL
  // event/<key>/: the oldest edition that is not more than 7 days in the past (or the newest one).
  const byKey = new Map<string, Ev[]>();
  for (const e of evs) {
    if (!e.data.key) continue;
    byKey.set(e.data.key, [...(byKey.get(e.data.key) ?? []), e]);
  }
  const limit = addDays(t, -7);
  for (const [key, list] of byKey) {
    const desc = [...list].sort((a, b) => b.start.getTime() - a.start.getTime());
    let current = desc[0];
    for (const s of desc.slice(1)) {
      if (s.start < limit) break;
      current = s;
    }
    current.isCurrent = true;
    current.path = `event/${key}/`;
    for (const s of list) s.siblings = desc;
  }
  return evs;
}

export async function upcomingEvents(): Promise<Ev[]> {
  return (await getEvents()).filter((e) => !e.isPast);
}

export async function pastEvents(): Promise<Ev[]> {
  return (await getEvents()).filter((e) => e.isPast).reverse();
}

export function nearby(e: Ev, all: Ev[], maxKm = 20, count = 6): Ev[] {
  const c = e.data.coords;
  if (!c) return [];
  return all
    .filter((o) => o !== e && !o.isPast && !(e.data.key && o.data.key === e.data.key))
    .filter((o) => o.data.coords && distanceKm(c, o.data.coords) <= maxKm)
    .slice(0, count);
}

async function listings(kind: 'groups' | 'shops'): Promise<Listing[]> {
  const entries = await getCollection(kind, (e) => e.data.status !== 'temp' && e.data.status !== 'obsolete');
  const k = kind === 'groups' ? 'group' : 'shop';
  return entries
    .map((e) => ({ id: e.id, kind: k as Listing['kind'], data: e.data, path: `${k === 'group' ? 'lauftreffs' : 'shops'}.html#${e.id}`, dist: fromCenter(e.data.coords) }))
    .sort((a, b) => a.data.name.localeCompare(b.data.name, 'de'));
}
export const getGroups = () => listings('groups');
export const getShops = () => listings('shops');

export async function getTags() {
  const tags = await getCollection('tags');
  return new Map(tags.map((t) => [t.id, t.data]));
}

export async function getSeries() {
  const series = await getCollection('series');
  return new Map(series.map((s) => [s.id, s.data]));
}

export function groupByMonth(evs: Ev[]): { key: string; label: Date; events: Ev[] }[] {
  const out: { key: string; label: Date; events: Ev[] }[] = [];
  for (const e of evs) {
    const key = iso(e.start).slice(0, 7);
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      g = { key, label: e.start, events: [] };
      out.push(g);
    }
    g.events.push(e);
  }
  return out;
}

/** Distance tags used for filtering; order = display order. */
export const DISTANCE_TAGS = ['5km', '10km', 'halbmarathon', 'marathon', 'ultramarathon'];
export const TYPE_TAGS = ['traillauf', 'berglauf', 'crosslauf', 'triathlon', 'duathlon', 'bahn'];

const TAG_ORDER = [...DISTANCE_TAGS, ...TYPE_TAGS];
/** Sort tags: distances first (short to long), then types, then the rest alphabetically. */
export function sortTags(tags: string[]): string[] {
  const rank = (t: string) => (TAG_ORDER.includes(t) ? TAG_ORDER.indexOf(t) : 100);
  return [...tags].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** Upcoming races sharing a distance or type tag, excluding `skip`; next ones first. */
export function similar(e: Ev, all: Ev[], skip: Ev[] = [], count = 6): Ev[] {
  const tags = e.data.tags.filter((t) => DISTANCE_TAGS.includes(t) || TYPE_TAGS.includes(t));
  if (!tags.length) return [];
  return all
    .filter((o) => o !== e && !o.isPast && !skip.includes(o) && !(e.data.key && o.data.key === e.data.key))
    .filter((o) => o.data.status !== 'temp' && o.data.tags.some((t) => tags.includes(t)))
    .slice(0, count);
}
