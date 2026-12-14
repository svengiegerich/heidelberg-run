import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { getCollection } from 'astro:content';
import { getEvents } from './data';

export interface Redirect {
  from: string;
  to: string;
}

/** All redirect pages: old per-year URLs of current events, obsolete events, and manual entries. */
export async function getRedirects(): Promise<Redirect[]> {
  const out: Redirect[] = [];
  for (const e of await getEvents()) {
    if (e.path !== e.yearPath) out.push({ from: e.yearPath, to: `/${e.path}` });
  }
  const obsolete = await getCollection('events', (e) => e.data.status === 'obsolete');
  for (const e of obsolete) out.push({ from: `event/${e.id}.html`, to: '/' });
  for (const kind of ['groups', 'shops'] as const) {
    // no detail pages for groups and shops: old URLs point to the entry in the list
    const all = await getCollection(kind);
    const list = kind === 'groups' ? '/lauftreffs.html' : '/shops.html';
    for (const e of all)
      out.push({ from: `${kind === 'groups' ? 'group' : 'shop'}/${e.id}.html`, to: e.data.status === 'obsolete' ? list : `${list}#${e.id}` });
  }
  // series pages were removed (2026-12): send them to the start page
  out.push({ from: 'series.html', to: '/' });
  for (const s of await getCollection('series')) out.push({ from: `serie/${s.id}.html`, to: '/' });
  const manual = parse(readFileSync('src/content/redirects.yaml', 'utf8')) as Redirect[];
  out.push(...manual);
  return out;
}

/** Redirects from directory-style event URLs (event/<key>/index.html); rendered by event/[key]/index.astro. */
export function isEventDirRedirect(r: Redirect): boolean {
  return /^event\/[^/]+\/index\.html$/.test(r.from);
}
