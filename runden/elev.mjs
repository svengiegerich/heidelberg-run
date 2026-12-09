import { readFileSync, writeFileSync } from 'node:fs';
const all = JSON.parse(readFileSync('runden/out.json'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const L of all) {
  const pts = L.coords.filter((_, i) => i % Math.max(1, Math.floor(L.coords.length / 300)) === 0);
  const el = [];
  for (let i = 0; i < pts.length; i += 100) {
    const q = pts.slice(i, i + 100).map((p) => p.join(',')).join('|');
    const r = await fetch(`https://api.opentopodata.org/v1/eudem25m?locations=${q}`);
    const j = await r.json(); el.push(...(j.results ?? []).map((x) => x.elevation));
    await sleep(1100);
  }
  let up = 0; for (let i = 1; i < el.length; i++) if (el[i] != null && el[i - 1] != null && el[i] > el[i - 1]) up += el[i] - el[i - 1];
  L.hm = Math.round(up); L.minmax = [Math.round(Math.min(...el.filter((x) => x != null))), Math.round(Math.max(...el.filter((x) => x != null)))];
  console.log(L.id, L.hm, L.minmax);
}
writeFileSync('runden/out.json', JSON.stringify(all));
