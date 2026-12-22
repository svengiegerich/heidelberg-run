import { readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { distanceKm } from './geo';

export type RouteEntry = CollectionEntry<'routes'> & {
  /** [lat, lon] track points from the GPX file */
  track: [number, number][];
  km: number;
  /** total ascent in metres, rounded to 5 m; undefined without elevation data */
  hm?: number;
  /** elevation per track point; empty without elevation data */
  ele: number[];
  path: string;
  gpx: string;
};

export const FEATURE_LABELS: Record<string, string> = {
  flach: 'Flach 🌾',
  huegelig: 'Hügelig ⛰️',
  wald: 'Wald 🌲',
  longrun: 'Long Run ⏳',
  raus: 'Raus aus HD 👋',
  beleuchtet: 'Beleuchtet 💡',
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
        ele,
        path: `strecke/${r.id}/`,
        gpx: `/strecken/${r.id}.gpx`,
      };
    })
    .sort((a, b) => a.km - b.km);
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

/** SVG path of the track shape, fitted into a w × h box with padding p (north up, true aspect). */
export function shapePath(track: [number, number][], w: number, h: number, p = 0): string {
  const k = Math.cos((track[0][0] * Math.PI) / 180);
  const xs = track.map((t) => t[1] * k);
  const ys = track.map((t) => -t[0]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((w - 2 * p) / (x1 - x0 || 1), (h - 2 * p) / (y1 - y0 || 1));
  const ox = (w - (x1 - x0) * s) / 2;
  const oy = (h - (y1 - y0) * s) / 2;
  return xs.map((x, i) => `${i ? 'L' : 'M'}${(ox + (x - x0) * s).toFixed(1)} ${(oy + (ys[i] - y0) * s).toFixed(1)}`).join('');
}

/** Elevation profile as SVG area path plus axis values, w × h box. */
export function profile(r: RouteEntry, w: number, h: number) {
  const { track, ele } = r;
  const dist = [0];
  for (let i = 1; i < track.length; i++) dist.push(dist[i - 1] + distanceKm(track[i - 1], track[i]));
  const total = dist[dist.length - 1];
  let min = Math.min(...ele);
  let max = Math.max(...ele);
  // at least 60 m of vertical range, so flat routes look flat
  if (max - min < 60) {
    const mid = (max + min) / 2;
    min = mid - 30;
    max = mid + 30;
  }
  const x = (d: number) => ((d / total) * w).toFixed(1);
  const y = (e: number) => (h - ((e - min) / (max - min)) * h).toFixed(1);
  const line = ele.map((e, i) => `${i ? 'L' : 'M'}${x(dist[i])} ${y(e)}`).join('');
  // y gridlines at round heights, x ticks at round distances (positions in % of the box)
  const yStep = max - min > 150 ? 50 : max - min > 60 ? 25 : 20;
  const yTicks: { label: string; pos: number }[] = [];
  for (let v = Math.ceil(min / yStep) * yStep; v <= max; v += yStep) {
    yTicks.push({ label: `${v} m`, pos: ((max - v) / (max - min)) * 100 });
  }
  const xStep = total > 15 ? 5 : total > 6 ? 2 : 1;
  const xTicks: { label: string; pos: number }[] = [];
  for (let v = 0; v <= total; v += xStep) xTicks.push({ label: `${v}`, pos: (v / total) * 100 });
  if (xTicks.length) xTicks[xTicks.length - 1].label += ' km';
  return { area: `${line}L${w} ${h}L0 ${h}Z`, line, min: Math.round(Math.min(...ele)), max: Math.round(Math.max(...ele)), total, yTicks, xTicks };
}

export const ROUTE_COLORS: Record<string, string> = {
  blau: '#3f59ff',
  gruen: '#1f8a5b',
  petrol: '#0b7285',
  orange: '#d9480f',
  beere: '#a61e4d',
  dunkel: '#1e1e1e',
};
export const colorOf = (r: RouteEntry): string => ROUTE_COLORS[r.data.color];

export const SURFACE_LABELS: Record<string, string> = {
  asphalt: 'Asphalt',
  weg: 'Feld- und Schotterweg',
  trail: 'Naturpfad',
  strasse: 'Straße mit Verkehr',
};
/** surface classes sorted by share, without zeros */
export function surfaceMix(r: RouteEntry): { key: string; label: string; pct: number }[] {
  const mix = r.data.surface_mix ?? {};
  return Object.entries(mix)
    .filter(([, v]) => v && v > 0)
    .sort((a, b) => b[1]! - a[1]!)
    .map(([key, pct]) => ({ key, label: SURFACE_LABELS[key], pct: pct! }));
}
