// Lists races from the running.life calendar (50 km around Heidelberg) that are missing in src/content/events.
// Candidates only: running.life is never proof for a date (see AGENTS.md). Prints a Markdown report.
// Run: node scripts/race-candidates.mjs > report.md
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const LIST_URL = 'https://running.life/laufkalender/deutschland/baden-wurttemberg/heidelberg?distance=50';
const MAX_PAGES = 30;
const DAY_TOLERANCE = 3;
const NEAR_KM = 3;
// Never candidates (AGENTS.md, rule 1).
const EXCLUDE = /self-transcendence|sri chinmoy/i;
// running.life slugs checked and deliberately left out (not a race, out of scope, part of another entry).
const IGNORE = new Set(JSON.parse(readFileSync('scripts/race-candidates-ignore.json', 'utf8')).map((x) => x.slug));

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

const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ');
const STOP = new Set(['lauf', 'tsv', 'und', 'zum', 'vom', 'bei', 'tri', 'laeufe', 'volkslauf', 'stadtlauf', 'firmenlauf', 'triathlon', 'des', 'der', 'die', 'und', 'mit', 'von', 'run', 'race', 'trail', 'the', 'heidelberg']);
const words = (s) => new Set(norm(s).split(' ').filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)));

const ours = walk('src/content/events').map((f) => {
  const d = parse(readFileSync(f, 'utf8'));
  return { file: f, date: String(d.date ?? ''), coords: d.coords, words: words(`${d.name} ${d.key} ${d.location ?? ''}`), keyWords: words(`${d.name} ${d.key}`) };
});

const dayDiff = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);

function covered(c) {
  const cw = words(c.name);
  return ours.some((o) => {
    if (!o.date || dayDiff(o.date, c.date) > DAY_TOLERANCE) return false;
    const shared = [...cw].some((w) => o.keyWords.has(w));
    const near = c.coords && o.coords && km(c.coords, o.coords) <= NEAR_KM;
    return shared || near;
  });
}

// Same race in any year (to tell "new edition missing" from "never listed").
const known = (name) => {
  const cw = words(name);
  return cw.size > 0 && ours.some((o) => [...cw].filter((w) => o.keyWords.has(w)).length >= Math.min(2, cw.size));
};

async function fetchPage(n) {
  const res = await fetch(`${LIST_URL}&page=${n}`, { headers: { 'user-agent': 'heidelberg.run race candidates (weekly)' } });
  if (!res.ok) throw new Error(`running.life page ${n}: HTTP ${res.status}`);
  return res.text();
}

function parsePage(html) {
  const events = new Map();
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j;
    try { j = JSON.parse(m[1]); } catch { continue; }
    if (j['@type'] !== 'ItemList') continue;
    for (const { item } of j.itemListElement ?? []) {
      if (!item?.url) continue;
      const geo = item.location?.geo;
      events.set(item.url, {
        url: item.url,
        name: item.name,
        date: item.startDate,
        place: item.location?.address?.addressLocality ?? item.location?.name ?? '',
        coords: geo ? [Number(geo.latitude), Number(geo.longitude)] : null,
      });
    }
  }
  // Cards: running.life leaves races with an expected date ("Erwartet") out of the JSON-LD.
  const cards = [];
  for (const m of html.matchAll(/data-race-url="([^"]+)"([\s\S]*?)(?=data-race-url="|$)/g)) {
    const [, url, body] = m;
    const title = body.match(/<h2 class="event-card-title[^"]*">\s*([^<]*?\S)\s*</)?.[1];
    const day = body.match(/event-calendar[^"]*">\s*<div>\s*<div>([^<]+)<\/div>\s*<div>([^<]+)<\/div>/);
    cards.push({ url, title: title?.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'"), day: day ? `${day[2]}. ${day[1]}` : '', expected: /label-status-expected/.test(body) });
  }
  return { events, cards };
}

const all = new Map();
const guessed = new Map();
let seenPages = 0;
for (let n = 1; n <= MAX_PAGES; n++) {
  const { events, cards } = parsePage(await fetchPage(n));
  if (!cards.length && !events.size) break;
  seenPages = n;
  for (const [u, e] of events) all.set(u, e);
  for (const c of cards) if (!events.has(c.url) && !all.has(c.url)) guessed.set(c.url, c);
}

const slug = (u) => u.replace(/^https:\/\/running\.life\/de\/termine\//, '').split('/')[0];
const skip = (name, url) => EXCLUDE.test(name ?? '') || IGNORE.has(slug(url));
const today = new Date().toISOString().slice(0, 10);
const fmt = (d) => d.split('-').reverse().join('.');

// Races with a date: missing if we have no edition within a few days.
const dated = [...all.values()]
  .filter((e) => e.date >= today && !skip(e.name, e.url) && !covered(e))
  .sort((a, b) => a.date.localeCompare(b.date));
// Races with an expected date only: worth a look only if we have never listed them.
const unknown = [...guessed.values()].filter((c) => c.title && !skip(c.title, c.url) && !known(c.title));

const out = [
  `Weekly comparison with [running.life](${LIST_URL}) (${all.size + guessed.size} races on ${seenPages} pages, as of ${fmt(today)}).`,
  '',
  'Candidates only: check every hit with the organiser before adding it (AGENTS.md, rules 1 to 4).',
  'Checked races that should never be added go into `scripts/race-candidates-ignore.json`.',
  '',
  `### Date listed by running.life, missing here (${dated.length})`,
  ...(dated.length
    ? dated.map((e) => `- [ ] ${fmt(e.date)} **${e.name}**, ${e.place}${known(e.name) ? ' · other years listed here' : ''} · [running.life](${e.url})`)
    : ['None.']),
  '',
  `### Date only expected by running.life, never listed here (${unknown.length})`,
  ...(unknown.length ? unknown.map((c) => `- [ ] ${c.day} **${c.title}** · [running.life](${c.url})`) : ['None.']),
];
console.log(out.join('\n'));
