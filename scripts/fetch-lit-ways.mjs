// Fetches lit ways (OSM tag lit=yes) in Heidelberg from the Overpass API and writes
//   public/data/lit-paths.json     compact geometry of lit paths (default map layer)
//   public/data/lit-roads.json     lit roads and sidewalks (loaded on demand)
//   src/data/lit-ways-stats.json   coverage of the lit tag (km per highway type and area)
// Runs in GitHub Actions (Overpass is not reachable from every environment).
// Data © OpenStreetMap contributors, ODbL.
import { writeFile, mkdir } from 'node:fs/promises';

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const HIGHWAYS = [
  'footway', 'path', 'cycleway', 'track', 'pedestrian', 'bridleway', 'steps',
  'living_street', 'residential', 'service', 'unclassified', 'tertiary', 'secondary', 'primary',
];
const QUERY = `[out:json][timeout:300];
area["boundary"="administrative"]["admin_level"="6"]["name"="Heidelberg"]->.hd;
way(area.hd)["highway"~"^(${HIGHWAYS.join('|')})$"];
out tags geom;
way(area.hd)["waterway"="river"]["name"="Neckar"];
out geom;`;

// paths the map shows by default; roads (incl. separately mapped sidewalks) are a second layer
const PATH_TYPES = new Set(['footway', 'path', 'cycleway', 'track', 'pedestrian', 'bridleway']);
const ROAD_TYPES = new Set(['living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'service']);

// rough areas for the coverage check (lat/lon boxes)
const AREAS = {
  'Neuenheimer Feld': [49.410, 8.655, 49.424, 8.685],
  Bahnstadt: [49.400, 8.655, 49.410, 8.680],
  Altstadt: [49.408, 8.690, 49.416, 8.718],
  Weststadt: [49.397, 8.678, 49.407, 8.700],
};
const NECKAR_BUFFER_M = 120;

async function overpass() {
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: new URLSearchParams({ data: QUERY }),
        headers: { 'User-Agent': 'heidelberg.run lit-ways (https://heidelberg.run)' },
      });
      if (res.ok) return await res.json();
      console.error(`${url}: HTTP ${res.status}`);
    } catch (e) {
      console.error(`${url}: ${e.message}`);
    }
  }
  throw new Error('No Overpass endpoint answered.');
}

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
function dist(a, b) {
  const x = rad(b.lon - a.lon) * Math.cos(rad((a.lat + b.lat) / 2));
  const y = rad(b.lat - a.lat);
  return Math.sqrt(x * x + y * y) * R;
}
const lengthOf = (g) => g.slice(1).reduce((s, p, i) => s + dist(g[i], p), 0);
const mid = (g) => g[Math.floor(g.length / 2)];
const r5 = (n) => Math.round(n * 1e5) / 1e5;

const data = await overpass();
const ways = data.elements.filter((e) => e.type === 'way' && e.tags?.highway && e.geometry?.length > 1);
const river = data.elements.filter((e) => e.tags?.waterway === 'river').flatMap((e) => e.geometry ?? []);
// densify river points so the nearest-point check is good enough at ~120 m
const riverPts = [];
for (let i = 1; i < river.length; i++) {
  const a = river[i - 1], b = river[i];
  const n = Math.max(1, Math.ceil(dist(a, b) / 40));
  for (let k = 0; k < n; k++) riverPts.push({ lat: a.lat + ((b.lat - a.lat) * k) / n, lon: a.lon + ((b.lon - a.lon) * k) / n });
}
const nearNeckar = (p) => riverPts.some((q) => Math.abs(q.lat - p.lat) < 0.002 && dist(p, q) < NECKAR_BUFFER_M);
const inBox = (p, [s, w, n, e]) => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e;

const litState = (t) => (t.lit === 'yes' || t.lit === '24/7' || t.lit === 'automatic' || /^\d/.test(t.lit ?? '') ? 'yes' : t.lit === 'no' ? 'no' : t.lit ? 'other' : 'unknown');
const blank = () => ({ yes: 0, no: 0, other: 0, unknown: 0 });
const byType = {};
const byArea = Object.fromEntries([...Object.keys(AREAS), 'Neckarufer (±120 m)'].map((k) => [k, blank()]));
const out = [];

for (const w of ways) {
  const t = w.tags;
  const hw = t.highway;
  if (t.footway === 'crossing' || t.cycleway === 'crossing') continue;
  if (t.access === 'private' || t.access === 'no') continue;
  const km = lengthOf(w.geometry) / 1000;
  const lit = litState(t);
  (byType[hw] ??= blank())[lit] += km;

  const isPath = PATH_TYPES.has(hw) && t.footway !== 'sidewalk';
  if (isPath) {
    const m = mid(w.geometry);
    for (const [name, box] of Object.entries(AREAS)) if (inBox(m, box)) byArea[name][lit] += km;
    if (nearNeckar(m)) byArea['Neckarufer (±120 m)'][lit] += km;
  }
  if (lit !== 'yes') continue;
  const layer = isPath ? 'p' : ROAD_TYPES.has(hw) || t.footway === 'sidewalk' ? 'r' : null;
  if (!layer) continue;
  out.push([layer, t.name ?? '', hw, t.surface ?? '', w.geometry.map((p) => [r5(p.lat), r5(p.lon)])]);
}

const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([a, b]) => [a, Math.round(b * 10) / 10]))]));
const stats = { fetched: new Date().toISOString().slice(0, 10), ways: out.length, byType: round(byType), byArea: round(byArea) };

await mkdir('public/data', { recursive: true });
await mkdir('src/data', { recursive: true });
for (const [layer, file] of [['p', 'lit-paths'], ['r', 'lit-roads']]) {
  await writeFile(`public/data/${file}.json`, JSON.stringify(out.filter((w) => w[0] === layer).map((w) => w.slice(1))));
}
await writeFile('src/data/lit-ways-stats.json', JSON.stringify(stats, null, 2) + '\n');

// summary for the Actions log
const pct = (v) => { const s = v.yes + v.no + v.other + v.unknown; return s ? `${Math.round((v.yes / s) * 100)} %` : '–'; };
console.log(`## Lit ways (${stats.fetched})\n\n${out.length} lit ways written.\n`);
console.log('| type | km total | lit=yes | lit=no | untagged | share lit |\n|---|---|---|---|---|---|');
for (const [k, v] of Object.entries(stats.byType)) console.log(`| ${k} | ${Math.round(v.yes + v.no + v.other + v.unknown)} | ${v.yes} | ${v.no} | ${v.unknown} | ${pct(v)} |`);
console.log('\n| area (paths only) | lit=yes | lit=no | untagged | share lit |\n|---|---|---|---|---|');
for (const [k, v] of Object.entries(stats.byArea)) console.log(`| ${k} | ${v.yes} | ${v.no} | ${v.unknown} | ${pct(v)} |`);
