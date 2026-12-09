// Data checks that go beyond the Zod schema in src/content.config.ts.
// Errors fail CI; warnings are printed only. Run: node scripts/validate-data.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parse } from 'yaml';

const ROOT = 'src/content';
const CENTER = [49.3988, 8.6724];
const MAX_KM = 65;
const WARN_KM = 50;
const MAX_DESC = 120;

const errors = [];
const warnings = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
let quiet = false; // no warnings for past events
const warn = (f, m) => quiet || warnings.push(`${f}: ${m}`);
const today = new Date().toISOString().slice(0, 10);

function km([lat1, lon1], [lat2, lon2]) {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.yaml') ? [p] : [];
  });
}

const tags = new Set(parse(readFileSync(join(ROOT, 'tags.yaml'), 'utf8')).map((t) => t.id));
const series = new Set(parse(readFileSync(join(ROOT, 'series.yaml'), 'utf8')).map((s) => s.id));

function checkCommon(f, d) {
  for (const t of d.tags ?? []) if (!tags.has(t)) err(f, `unknown tag "${t}" (add it to tags.yaml first)`);
  for (const s of d.series ?? []) if (!series.has(s)) err(f, `unknown series "${s}" (add it to series.yaml first)`);
  if (d.description && d.description.length > MAX_DESC) warn(f, `description has ${d.description.length} chars (max ${MAX_DESC})`);
  for (const l of d.links ?? []) if (!l.label || !l.url) err(f, 'link needs label and url');
  if (d.coords) {
    const dist = km(CENTER, d.coords);
    if (dist > MAX_KM) err(f, `${dist.toFixed(1)} km from Heidelberg (max ${MAX_KM})`);
    else if (dist > WARN_KM) warn(f, `${dist.toFixed(1)} km from Heidelberg (> ${WARN_KM}, only for special events)`);
  }
}

const seen = new Map();
for (const f of walk(join(ROOT, 'events'))) {
  const d = parse(readFileSync(f, 'utf8'));
  const id = basename(f, '.yaml');
  const dirYear = basename(join(f, '..'));
  quiet = (d.date_end ?? d.date ?? '9999') < today;
  checkCommon(f, d);
  if (!/^\d{4}-[a-z0-9-]+$/.test(id)) err(f, 'file name must be <year>-<name>.yaml');
  if (!id.startsWith(`${dirYear}-`)) err(f, `file name must start with folder year ${dirYear}`);
  if (d.date && !d.date.startsWith(dirYear)) err(f, `date ${d.date} is not in folder year ${dirYear}`);
  if (d.date_end && d.date && d.date_end < d.date) err(f, 'date_end before date');
  if (d.status !== 'temp' && !d.coords) warn(f, 'no coords: not on map, no distance');
  if (d.key) {
    const k = `${d.key}@${(d.date ?? dirYear).slice(0, 4)}`;
    if (seen.has(k)) err(f, `key "${d.key}" used twice in the same year (also ${seen.get(k)})`);
    seen.set(k, f);
  }
}
quiet = false;
for (const dir of ['groups', 'shops']) for (const f of walk(join(ROOT, dir))) checkCommon(f, parse(readFileSync(f, 'utf8')));

for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
