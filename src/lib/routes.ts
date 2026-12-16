import { readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { distanceKm } from './geo';

export type RouteEntry = CollectionEntry<'routes'> & {
  /** [lat, lon] track points from the GPX file */
  track: [number, number][];
  km: number;
  /** total ascent in metres, rounded to 5 m; undefined without elevation data */
  hm?: number;
  path: string;
  gpx: string;
};

export const FEATURE_LABELS: Record<string, string> = {
  flach: 'Flach',
  huegelig: 'Hügelig',
  wald: 'Wald',
  beleuchtet: 'Beleuchtet',
};

/** Reads the track of a route from public/strecken/<id>.gpx. */
function readGpx(id: string): { track: [number, number][]; ele: number[] } {
  const xml = readFileSync(`public/strecken/${id}.gpx`, 'utf8');
  const track: [number, number][] = [];
  const ele: number[] = [];
  for (const m of xml.matchAll(/<trkpt\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"\s*>(?:\s*<ele>([-\d.]+)<\/ele>)?/g)) {
    track.push([Number(m[1]), Number(m[2])]);
    if (m[3] !== undefined) ele.push(Number(m[3]));
  }
  return { track, ele: ele.length === track.length ? ele : [] };
}

/** Ascent with a 3 m threshold, so noise of the elevation model on flat ground does not add up. */
function ascent(ele: number[]): number {
  let up = 0;
  let ref = ele[0];
  for (const e of ele) {
    if (e > ref + 3) {
      up += e - ref;
      ref = e;
    } else if (e < ref - 3) ref = e;
  }
  return up;
}

let cache: RouteEntry[] | undefined;
export async function getRoutes(): Promise<RouteEntry[]> {
  if (cache) return cache;
  const entries = await getCollection('routes');
  cache = entries
    .map((r) => {
      const { track, ele } = readGpx(r.id);
      const km = track.slice(1).reduce((s, p, i) => s + distanceKm(track[i], p), 0);
      return {
        ...r,
        track,
        km,
        hm: ele.length ? Math.round(ascent(ele) / 5) * 5 : undefined,
        path: `strecke/${r.id}/`,
        gpx: `/strecken/${r.id}.gpx`,
      };
    })
    .sort((a, b) => a.data.name.localeCompare(b.data.name, 'de'));
  return cache;
}

/** "8,4 km · 10 hm" */
export function routeFacts(r: RouteEntry): string {
  const km = `${r.km.toFixed(1).replace('.', ',')} km`;
  return r.hm !== undefined ? `${km} · ${r.hm} hm` : km;
}

/** "Sven (heidelberg.run)" */
export function byLine(r: RouteEntry): string {
  return r.data.by.note ? `${r.data.by.name} (${r.data.by.note})` : r.data.by.name;
}
