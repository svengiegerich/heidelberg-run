import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const HW = '^(footway|path|cycleway|track|pedestrian|bridleway|steps|living_street|residential|service|unclassified|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link)$';
const tiles = [];
for (let la = 49.34; la < 49.48; la += 0.035) for (let lo = 8.56; lo < 8.80; lo += 0.06) tiles.push([la, lo, Math.min(la + 0.035, 49.48), Math.min(lo + 0.06, 8.80)]);
const seen = new Set(); const els = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [s, w, n, e] of tiles) {
  const Q = `[out:json][timeout:180];way(${s.toFixed(3)},${w.toFixed(3)},${n.toFixed(3)},${e.toFixed(3)})["highway"~"${HW}"]["access"!~"^(private|no)$"];out tags geom;`;
  let ok = false;
  for (let attempt = 0; attempt < 6 && !ok; attempt++) {
    const url = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'][attempt % 2];
    try {
      const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: Q }), headers: { 'User-Agent': 'heidelberg.run route research' } });
      if (r.ok) { for (const el of (await r.json()).elements) if (!seen.has(el.id)) { seen.add(el.id); els.push(el); } ok = true; }
      else console.error(url, r.status);
    } catch (err) { console.error(url, err.message); }
    if (!ok) await sleep(10000 * (attempt + 1));
  }
  if (!ok) throw new Error('tile failed');
  console.log('tile', s, w, els.length);
  await sleep(2000);
}
const data = { elements: els };
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const ways = data.elements.filter((e) => e.geometry).map((e) => {
  const t = e.tags;
  return [t.highway, t.name ?? '', t.surface ?? '', t.footway ?? '', t.foot ?? '', t.lit ?? '', t.sac_scale ?? '', e.geometry.map((p) => [r5(p.lat), r5(p.lon)])];
});
writeFileSync('net.json.gz', gzipSync(JSON.stringify(ways)));
console.log(ways.length, 'ways');
