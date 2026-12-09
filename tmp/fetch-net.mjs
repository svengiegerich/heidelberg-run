import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const Q = `[out:json][timeout:600][maxsize:1073741824];
way(49.34,8.56,49.48,8.80)["highway"~"^(footway|path|cycleway|track|pedestrian|bridleway|steps|living_street|residential|service|unclassified|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link)$"]["access"!~"^(private|no)$"];
out tags geom;`;
let data;
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: Q }), headers: { 'User-Agent': 'heidelberg.run route research' } });
  if (r.ok) { data = await r.json(); break; }
  console.error(url, r.status);
}
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const ways = data.elements.filter((e) => e.geometry).map((e) => {
  const t = e.tags;
  return [t.highway, t.name ?? '', t.surface ?? '', t.footway ?? '', t.foot ?? '', t.lit ?? '', t.sac_scale ?? '', e.geometry.map((p) => [r5(p.lat), r5(p.lon)])];
});
writeFileSync('net.json.gz', gzipSync(JSON.stringify(ways)));
console.log(ways.length, 'ways');
