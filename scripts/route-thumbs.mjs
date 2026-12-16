// Renders a small map thumbnail per route (OpenFreeMap Liberty + track) into public/strecken/vorschau/<name>.webp.
// The route list shows it instead of the abstract track shape. Needs network access to tiles.openfreemap.org,
// so it runs in the "Route thumbnails" workflow (manual); run it again after adding or changing a route.
// Usage: node scripts/route-thumbs.mjs [--all]   (default: only routes without a thumbnail)
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { parse } from 'yaml';
import sharp from 'sharp';
import { chromium } from 'playwright';

const SIZE = 240; // CSS px, rendered at 2x
const OUT = 'public/strecken/vorschau';
const all = process.argv.includes('--all');

// keep in sync with ROUTE_COLORS in src/lib/routes.ts
const COLORS = { blau: '#3f59ff', gruen: '#1f8a5b', petrol: '#0b7285', orange: '#d9480f', beere: '#a61e4d', dunkel: '#1e1e1e' };

const routes = readdirSync('src/content/routes')
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => {
    const id = f.replace(/\.yaml$/, '');
    const data = parse(readFileSync(`src/content/routes/${f}`, 'utf8'));
    const xml = readFileSync(`public/strecken/${id}.gpx`, 'utf8');
    const track = [...xml.matchAll(/<trkpt\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"/g)].map((m) => [Number(m[2]), Number(m[1])]);
    return { id, color: COLORS[data.color] ?? COLORS.blau, track };
  })
  .filter((r) => all || !existsSync(`${OUT}/${r.id}.webp`));

if (!routes.length) {
  console.log('All routes have a thumbnail.');
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });

const page = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/node_modules/maplibre-gl/dist/maplibre-gl.css">
<script src="/node_modules/maplibre-gl/dist/maplibre-gl.js"></script>
<style>html,body{margin:0}#m{width:${SIZE}px;height:${SIZE}px}</style></head>
<body><div id="m"></div></body></html>`;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(page);
  const file = join('.', decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith('node_modules/maplibre-gl/dist/') || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(4323);

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const tab = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 2 });
for (const r of routes) {
  await tab.goto('http://localhost:4323/');
  await tab.evaluate(
    ({ track, color }) =>
      new Promise((resolve, reject) => {
        const lons = track.map((p) => p[0]);
        const lats = track.map((p) => p[1]);
        const map = new maplibregl.Map({
          container: 'm',
          style: 'https://tiles.openfreemap.org/styles/liberty',
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
          bounds: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
          fitBoundsOptions: { padding: 22 },
        });
        map.on('error', (e) => reject(String(e.error?.message ?? e)));
        map.on('load', () => {
          map.addSource('r', { type: 'geojson', data: { type: 'LineString', coordinates: track } });
          map.addLayer({ id: 'casing', type: 'line', source: 'r', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7 } });
          map.addLayer({ id: 'line', type: 'line', source: 'r', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': color, 'line-width': 4 } });
          map.addSource('s', { type: 'geojson', data: { type: 'Point', coordinates: track[0] } });
          map.addLayer({ id: 'start', type: 'circle', source: 's', paint: { 'circle-radius': 5, 'circle-color': '#1e1e1e', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
          map.once('idle', resolve);
        });
      }),
    r,
  );
  const png = await tab.screenshot();
  await sharp(png).webp({ quality: 78 }).toFile(`${OUT}/${r.id}.webp`);
  console.log(`- ${r.id}.webp`);
}
await browser.close();
server.close();
