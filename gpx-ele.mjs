import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const f of readdirSync('gpx').filter((f) => f.endsWith('.gpx'))) {
  let x = readFileSync(`gpx/${f}`, 'utf8');
  const pts = [...x.matchAll(/<trkpt lat="([\d.]+)" lon="([\d.]+)">/g)].map((m) => [m[1], m[2]]);
  const el = [];
  for (let i = 0; i < pts.length; i += 100) {
    const q = pts.slice(i, i + 100).map((p) => p.join(',')).join('|');
    const j = await (await fetch(`https://api.opentopodata.org/v1/eudem25m?locations=${q}`)).json();
    el.push(...j.results.map((r) => r.elevation));
    await sleep(1100);
  }
  let i = 0;
  x = x.replace(/<trkpt (lat="[\d.]+" lon="[\d.]+")>(<ele>[^<]*<\/ele>)?<\/trkpt>/g, (_, a) => `<trkpt ${a}><ele>${el[i++].toFixed(1)}</ele></trkpt>`);
  writeFileSync(`gpx/${f}`, x);
  console.log(f, pts.length, Math.min(...el), Math.max(...el));
}
