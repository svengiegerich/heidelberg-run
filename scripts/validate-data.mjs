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

// Style rules for free texts, see "Writing descriptions" in AGENTS.md.
// Past events are skipped (quiet), so old entries do not block CI.
const DESC_ERRORS = [
  [/!/, 'no exclamation marks'],
  [/\p{Extended_Pictographic}/u, 'no emojis'],
  [/\.$/, 'no full stop at the end'],
  [/\d(km|hm)\b/, 'space between number and unit ("5 km")'],
  [/\b\d+\.\d{1,2} ?km\b/, 'decimal comma ("8,7 km")'],
  [/\d ?[xX] ?\d/, 'use × for relays ("4 × 2,5 km")'],
  [/\b(du|dich|dir|dein\w*|euch|euer|eure\w*|Ihnen)\b/i, 'no direct address'],
  [
    /(?<!\p{L})(schönste\p{L}*|größte\p{L}*|beste[nrs]?|einzigartig\p{L}*|unvergesslich\p{L}*|atemberaubend\p{L}*|traumhaft\p{L}*|legendär\p{L}*|spektakulär\p{L}*|highlight\p{L}*|super|toll\p{L}*|mega|kult|event\p{L}*|jetzt anmelden|nicht verpassen)(?!\p{L})/iu,
    'no marketing words',
  ],
];
const DESC_WARNINGS = [
  [/\b(Start|Ziel|Treffpunkt)\b|\d Uhr\b/, 'start, finish or time belong in meeting_point'],
  [/Veranstalter|\((TV|TSV|SV|TG|TuS|LC|DJK)\b/, 'organiser does not belong in the description'],
  [/\b(neu|erstmals|Jubiläum\w*)\b/i, 'time-bound wording ("neu", "Jubiläum") is wrong next year'],
  [/walking/i, 'walking is not covered (see tags rule)'],
];
const MEETING = /^(Start\/Ziel|Start|Treffpunkt|Veranstaltungsort): /;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9äöüß]/g, '');

function checkDescription(f, d) {
  const t = d.description;
  if (d.meeting_point && !MEETING.test(d.meeting_point))
    warn(f, 'meeting_point should start with "Start/Ziel: ", "Start: ", "Treffpunkt: " or "Veranstaltungsort: "');
  if (!t || quiet) return;
  if (t.length > MAX_DESC) err(f, `description has ${t.length} chars (max ${MAX_DESC})`);
  for (const [re, m] of DESC_ERRORS) if (re.test(t)) err(f, `description: ${m}`);
  for (const [re, m] of DESC_WARNINGS) if (re.test(t)) warn(f, `description: ${m}`);
  if (d.name && norm(d.name).includes(norm(t))) warn(f, 'description only repeats the name');
}

function checkCommon(f, d) {
  for (const t of d.tags ?? []) if (!tags.has(t)) err(f, `unknown tag "${t}" (add it to tags.yaml first)`);
  for (const s of d.series ?? []) if (!series.has(s)) err(f, `unknown series "${s}" (add it to series.yaml first)`);
  checkDescription(f, d);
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

// routes: a GPX track per entry, closed loop (start = finish), start point on the track, title rules (AGENTS.md)
const ROUTE_NAME_MAX = 32;
const routeTitles = [];
for (const f of walk(join(ROOT, 'routes'))) {
  const id = basename(f, '.yaml');
  const d = parse(readFileSync(f, 'utf8'));
  const title = String(d.name ?? '');
  if (title.length > ROUTE_NAME_MAX) err(f, `route name is longer than ${ROUTE_NAME_MAX} characters`);
  const generic = title.match(/loop|trail|runde|tour(?!i)|strecke|route|(?<![a-zäöü])(?:lauf|run)(?![a-zäöü])|\d+\s*(?:km|hm)|schönste|beste|!/i);
  if (generic) err(f, `route name must not contain "${generic[0]}", see "Naming routes" in AGENTS.md`);
  if (routeTitles.some((t) => t.title.toLowerCase() === title.toLowerCase())) err(f, `duplicate route name "${title}"`);
  routeTitles.push({ f, title });
  let xml;
  try {
    xml = readFileSync(`public/strecken/${id}.gpx`, 'utf8');
  } catch {
    err(f, `missing track public/strecken/${id}.gpx`);
    continue;
  }
  const pts = [...xml.matchAll(/<trkpt\s+lat="([-\d.]+)"\s+lon="([-\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  if (pts.length < 10) err(f, 'GPX track has fewer than 10 points');
  else {
    if (km(pts[0], pts[pts.length - 1]) > 0.15) err(f, 'route must be a loop: start and finish more than 150 m apart');
    if (d.start?.coords && Math.min(...pts.map((p) => km(p, d.start.coords))) > 0.15) warn(f, 'start point is more than 150 m off the track');
    if (km(CENTER, pts[0]) > WARN_KM) warn(f, `${Math.round(km(CENTER, pts[0]))} km from Heidelberg`);
  }
}

// at most one in ten titles (but always one) may start with the same word
const firstWords = Map.groupBy(routeTitles, (t) => t.title.split(/[\s-]/)[0].toLowerCase());
for (const [word, list] of firstWords) {
  if (list.length > Math.max(1, Math.ceil(routeTitles.length / 10))) {
    warn(list[list.length - 1].f, `${list.length} route names start with "${word}", vary the titles`);
  }
}

for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
