import { distanceKm } from './geo';

type Point = [number, number];
export interface TrackPart {
  /** number of lower tracks on the same path, at most MAX_BELOW */
  below: number;
  points: Point[];
}

/** tracks closer than this lie on top of each other on an overview map */
const NEAR_KM = 0.04;
/** shorter parts are merged into their neighbours, so crossings do not flicker */
const MIN_PART_KM = 0.15;
const STEP_KM = 0.025;
const MAX_BELOW = 3;
/** grid cell in degrees, larger than NEAR_KM in both directions */
const CELL = 0.0006;

/** Adds points on long segments; all original points are kept. */
function densify(track: Point[]): Point[] {
  const out: Point[] = [track[0]];
  for (let i = 1; i < track.length; i++) {
    const [a, b] = [track[i - 1], track[i]];
    const n = Math.max(1, Math.ceil(distanceKm(a, b) / STEP_KM));
    for (let j = 1; j < n; j++) {
      out.push([+(a[0] + ((b[0] - a[0]) * j) / n).toFixed(5), +(a[1] + ((b[1] - a[1]) * j) / n).toFixed(5)]);
    }
    out.push(b);
  }
  return out;
}

export const lengthKm = (points: Point[]) => points.slice(1).reduce((s, p, i) => s + distanceKm(points[i], p), 0);

/** Splits each track (in drawing order, lowest first) by the number of lower tracks on the same path. */
export function splitShared(tracks: Point[][]): TrackPart[][] {
  const grid = new Map<string, { t: number; p: Point }[]>();
  const cell = (p: Point) => [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)];

  return tracks.map(densify).map((track, t) => {
    const counts = track.map((p) => {
      const [y, x] = cell(p);
      const near = new Set<number>();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          for (const o of grid.get(`${y + dy},${x + dx}`) ?? [])
            if (!near.has(o.t) && distanceKm(p, o.p) < NEAR_KM) near.add(o.t);
      return Math.min(near.size, MAX_BELOW);
    });
    for (const p of track) {
      const key = cell(p).join();
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push({ t, p });
    }

    let parts: TrackPart[] = [];
    for (let i = 1; i < track.length; i++) {
      const below = Math.min(counts[i - 1], counts[i]);
      const last = parts[parts.length - 1];
      if (last?.below === below) last.points.push(track[i]);
      else parts.push({ below, points: [track[i - 1], track[i]] });
    }
    while (parts.length > 1) {
      const lengths = parts.map((p) => lengthKm(p.points));
      const i = lengths.indexOf(Math.min(...lengths));
      if (lengths[i] >= MIN_PART_KM) break;
      const longer = (lengths[i - 1] ?? -1) > (lengths[i + 1] ?? -1) ? i - 1 : i + 1;
      parts[i].below = parts[longer].below;
      parts = parts.reduce<TrackPart[]>((acc, p) => {
        const last = acc[acc.length - 1];
        if (last?.below === p.below) last.points.push(...p.points.slice(1));
        else acc.push(p);
        return acc;
      }, []);
    }
    return parts;
  });
}
