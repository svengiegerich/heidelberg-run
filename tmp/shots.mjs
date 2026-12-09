import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, devices } from 'playwright';
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try { res.writeHead(200, { 'Content-Type': T[extname(p)] ?? 'application/octet-stream' }).end(await readFile(join('dist', p))); }
  catch { res.writeHead(404).end(); }
}).listen(4323);
const out = 'shots'; await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const shoot = async (name, ctxOpts, fn, hash = '') => {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(`http://localhost:4323/laufen-im-dunkeln.html${hash}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, document.getElementById('lit-map').offsetTop - 8));
  if (fn) await fn(page);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${name}.png` });
  await ctx.close();
};
const phone = devices['iPhone 13'];
await shoot('1-mobil-start', phone, async (p) => p.evaluate(() => window.scrollTo(0, 0)));
await shoot('2-mobil-neuenheimer-feld', phone, null, '#15/49.4165/8.672');
await shoot('3-mobil-bahnstadt', phone, null, '#15/49.4055/8.668');
await shoot('4-mobil-neckar-altstadt', phone, null, '#15/49.4115/8.700');
await shoot('5-mobil-mit-strassen', phone, async (p) => { await p.check('#lit-roads'); await p.waitForLoadState('networkidle'); }, '#14/49.4093/8.69');
await shoot('6-desktop', { viewport: { width: 1280, height: 900 } });
await browser.close(); server.close();
