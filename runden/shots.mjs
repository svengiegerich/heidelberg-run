import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { chromium, devices } from 'playwright';
const s = createServer(async (q, r) => { try { r.end(await readFile('runden' + new URL(q.url, 'http://x').pathname)); } catch { r.writeHead(404).end(); } }).listen(4324);
await mkdir('shots', { recursive: true }); const b = await chromium.launch();
const ids = JSON.parse(await readFile('runden/out.json')).map((l) => l.id);
for (const id of ids) { const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 }); const p = await c.newPage();
  await p.goto(`http://localhost:4324/preview.html#${id}`, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000); await p.screenshot({ path: `shots/runde-${id}.png` }); await c.close(); }
await b.close(); s.close();
