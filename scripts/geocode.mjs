// Fill missing `coords` of upcoming events via OpenStreetMap Nominatim.
// Tries the meeting point first (e.g. "Stadion Schifferstadt"), then the town.
// Adds a note to `internal.notes` saying where the coordinates came from.
// Usage: node scripts/geocode.mjs [--dry-run]
// Runs in GitHub Actions (.github/workflows/geocode.yml); Nominatim allows max. 1 request per second.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument } from 'yaml';

const ROOT = 'src/content/events';
const CENTER = [49.3988, 8.6724];
const MAX_KM = 65;
const dryRun = process.argv.includes('--dry-run');
const today = new Date().toISOString().slice(0, 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rad = (x) => (x * Math.PI) / 180;
function distanceKm([lat1, lon1], [lat2, lon2]) {
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function lookup(query) {
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: query, format: 'json', limit: '1', countrycodes: 'de' })}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'heidelberg.run geocoder (+https://heidelberg.run)' } });
  if (!process.env.NO_SLEEP) await sleep(1100);
  if (!res.ok) throw new Error(`Nominatim ${res.status} for "${query}"`);
  const [hit] = await res.json();
  if (!hit) return null;
  const coords = [Number(Number(hit.lat).toFixed(5)), Number(Number(hit.lon).toFixed(5))];
  return distanceKm(CENTER, coords) <= MAX_KM ? coords : null;
}

const files = readdirSync(ROOT, { recursive: true })
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => join(ROOT, f));

let changed = 0;
for (const file of files) {
  const doc = parseDocument(readFileSync(file, 'utf8'));
  const d = doc.toJS();
  if (d.coords || d.status === 'obsolete' || !d.location) continue;
  if (d.date && String(d.date) < today) continue;

  const place = d.meeting_point?.replace(/^[^:]*:\s*/, '').trim();
  const queries = [...(place ? [[`${place}, ${d.location}`, 'Treffpunkt']] : []), [d.location, 'Ortsmitte']];
  let found = null;
  for (const [q, kind] of queries) {
    const coords = await lookup(q);
    if (coords) {
      found = { coords, kind, q };
      break;
    }
  }
  if (!found) {
    console.log(`not found: ${file}`);
    continue;
  }
  console.log(`${file}: ${found.coords.join(', ')} (${found.kind}: ${found.q})`);
  changed++;
  if (dryRun) continue;

  const seq = doc.createNode(found.coords);
  seq.flow = true;
  doc.set('coords', seq);
  const note = `Koordinaten automatisch (${found.kind}, OpenStreetMap: "${found.q}"), ${today}.`;
  const notes = (d.internal?.notes ?? []).filter((n) => !/Keine Koordinaten/i.test(n));
  const notesNode = doc.createNode([...notes, note]);
  notesNode.flow = true;
  doc.setIn(['internal', 'notes'], notesNode);
  writeFileSync(file, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
}
console.log(`${changed} event(s) ${dryRun ? 'would be' : ''} updated`);
