import { distanceKm } from './geo';

type Point = [number, number];
export interface TrackPart {
  /** true where an earlier (lower) track runs along the same path */
  shared: boolean;
  points: Point[];
}

/** tracks closer than this lie on top of each other on an overview map */
const NEAR_KM = 0.04;
/** shorter parts are merged into their neighbours, so crossings do not flicker */
const MIN_PART_KM = 0.15;
const STEP_KM = 0.025;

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

/** Splits each track (in drawing order, lowest first) into parts it shares with a lower track and parts of its own. */
export function splitShared(tracks: Point[][]): TrackPart[][] {
  const dense = tracks.map(densify);
  return dense.map((track, t) => {
    const lower = dense.slice(0, t).flat();
    // cheap latitude check first, most points are far away
    const near = track.map((p) => lower.some((q) => Math.abs(p[0] - q[0]) < 0.0005 && distanceKm(p, q) < NEAR_KM));
    let parts: TrackPart[] = [];
    for (let i = 1; i < track.length; i++) {
      const shared = near[i - 1] && near[i];
      const last = parts[parts.length - 1];
      if (last?.shared === shared) last.points.push(track[i]);
      else parts.push({ shared, points: [track[i - 1], track[i]] });
    }
    for (;;) {
      const lengths = parts.map((p) => lengthKm(p.points));
      const min = Math.min(...lengths);
      if (parts.length < 2 || min >= MIN_PART_KM) break;
      parts[lengths.indexOf(min)].shared = !parts[lengths.indexOf(min)].shared;
      parts = parts.reduce<TrackPart[]>((acc, p) => {
        const last = acc[acc.length - 1];
        if (last?.shared === p.shared) last.points.push(...p.points.slice(1));
        else acc.push(p);
        return acc;
      }, []);
    }
    return parts;
  });
}
