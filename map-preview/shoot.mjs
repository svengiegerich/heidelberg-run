import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const styles = ['osm','osm-gray','carto-positron','carto-voyager','basemapde-grau','basemapde-farbe','opentopomap','ofm-positron','ofm-bright','ofm-liberty','stadia-smooth','stadia-outdoors','stamen-terrain','pm-light','pm-grayscale'];
mkdirSync('map-preview/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 560 }, deviceScaleFactor: 2 });
page.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text().slice(0, 200)));
for (const scene of ['stadt', 'wald']) for (const s of styles) {
  console.log(scene, s);
  try {
    await page.goto(`http://localhost:8080/map-preview/preview.html?style=${s}&scene=${scene}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
    await page.screenshot({ path: `map-preview/shots/${scene}-${s}.png` });
  } catch (e) { console.log('  FAIL', e.message.slice(0, 200)); }
}
await browser.close();
