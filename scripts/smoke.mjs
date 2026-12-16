// Smoke test of the built site in a mobile browser; saves screenshots to test-results/.
// Run after `npm run build`. PW_CHROMIUM=/path/to/chrome overrides the browser binary.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, devices } from 'playwright';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ics': 'text/calendar', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(join('dist', p));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end(await readFile('dist/404.html'));
  }
}).listen(4322);

const PAGES = [
  ['start', '/'],
  ['filter', '/?d=halbmarathon&r=20'],
  ['event', '/event/heidelberg-halbmarathon/'],
  ['lauftreffs', '/lauftreffs.html'],
  ['strecken', '/strecken.html'],
  ['strecke', '/strecke/bahnstadt-loop/'],
  ['archiv', '/events-old.html'],
  ['kategorie', '/tag/traillauf.html'],
];

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort()); // no external requests (tiles, analytics)
const page = await ctx.newPage();
const failures = [];
page.on('pageerror', (e) => failures.push(`JS error: ${e.message}`));
await mkdir('test-results', { recursive: true });

for (const [name, path] of PAGES) {
  const res = await page.goto(`http://localhost:4322${path}`, { waitUntil: 'load' });
  if (res?.status() !== 200) failures.push(`${path}: HTTP ${res?.status()}`);
  if (!(await page.locator('h1').count())) failures.push(`${path}: no <h1>`);
  await page.screenshot({ path: `test-results/${name}.png` });
}

// filter: halfmarathon chip must hide non-matching races in the start page list
await page.goto('http://localhost:4322/?d=halbmarathon', { waitUntil: 'load' });
const visible = await page.locator('[data-filterable] [data-tags]:visible').count();
const all = await page.locator('[data-filterable] [data-tags]').count();
if (!(visible > 0 && visible < all)) failures.push(`filter: ${visible} of ${all} races visible`);

// list/map toggle shows the map
await page.goto('http://localhost:4322/', { waitUntil: 'load' });
await page.click('[data-view="map"]');
if (!(await page.locator('[data-home-map] .leaflet-interactive').count())) failures.push('map view: no markers');
await page.screenshot({ path: 'test-results/start-karte.png' });

// the old map page redirects to the map view of the start page
await page.goto('http://localhost:4322/map.html', { waitUntil: 'load' });
await page.waitForURL('**/#karte', { timeout: 5000 }).catch(() => failures.push('map.html: redirect did not happen'));
await page.waitForSelector('[data-home-map] .leaflet-interactive', { timeout: 5000 }).catch(() => failures.push('#karte: map view not shown'));
await page.screenshot({ path: 'test-results/karte.png' });

// legacy per-year URL redirects to the stable event URL
await page.goto('http://localhost:4322/event/2027-heidelberg-halbmarathon.html', { waitUntil: 'load' });
await page.waitForURL('**/event/heidelberg-halbmarathon/', { timeout: 5000 }).catch(() => failures.push('redirect did not happen'));

await browser.close();
server.close();
for (const f of failures) console.error(f);
console.log(failures.length ? `${failures.length} failures` : 'smoke test passed');
process.exit(failures.length ? 1 : 0);
