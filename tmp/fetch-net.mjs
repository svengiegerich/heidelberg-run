// reads net.geojsonseq (osmium export) and writes compact net.json.gz
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const HW = new Set(['footway','path','cycleway','track','pedestrian','bridleway','steps','living_street','residential','service','unclassified','tertiary','tertiary_link','secondary','secondary_link','primary','primary_link']);
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const ways = [];
for (const line of readFileSync('net.geojsonseq', 'utf8').split('\n')) {
  const s = line.replace(/^\x1e/, '').trim(); if (!s) continue;
  const f = JSON.parse(s); const t = f.properties;
  if (f.geometry?.type !== 'LineString' || !HW.has(t.highway) || /^(private|no)$/.test(t.access ?? '')) continue;
  ways.push([t.highway, t.name ?? '', t.surface ?? '', t.footway ?? '', t.foot ?? '', t.lit ?? '', t.sac_scale ?? '', f.geometry.coordinates.map(([lon, lat]) => [r5(lat), r5(lon)])]);
}
writeFileSync('net.json.gz', gzipSync(JSON.stringify(ways)));
console.log(ways.length, 'ways');
