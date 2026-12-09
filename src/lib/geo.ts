import { SITE } from './site';

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceKm(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearing(a: [number, number], b: [number, number]): number {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x =
    Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const DIRS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
export function direction(deg: number): string {
  return DIRS[Math.round(deg / 45) % 8];
}

export function fromCenter(c?: [number, number]): { km: number; dir: string } | undefined {
  if (!c) return undefined;
  return { km: distanceKm(SITE.center, c), dir: direction(bearing(SITE.center, c)) };
}

export function osmLink(c: [number, number]): string {
  return `https://www.openstreetmap.org/?mlat=${c[0]}&mlon=${c[1]}#map=15/${c[0]}/${c[1]}`;
}

/** Distance label for places outside Heidelberg, e.g. "18 km von Heidelberg"; empty inside the city (< 5 km). */
export function distLabel(d?: { km: number }): string {
  if (!d || d.km < 5) return '';
  return `${Math.round(d.km)} km von Heidelberg`;
}
