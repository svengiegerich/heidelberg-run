import type { APIRoute } from 'astro';
import { getEvents, getGroups, getShops, getSeries } from '../lib/data';
import { SITE } from '../lib/site';

export const GET: APIRoute = async () => {
  const evs = await getEvents();
  const used = new Set(evs.filter((e) => !e.isPast).flatMap((e) => e.data.tags));
  const paths = [
    '', 'lauftreffs.html', 'tags.html', 'series.html', 'map.html', 'shops.html', 'info.html', 'events-old.html',
    ...[...used].map((t) => `tag/${t}.html`),
    ...[...(await getSeries()).keys()].map((s) => `serie/${s}.html`),
    ...(await getGroups()).map((g) => g.path),
    ...(await getShops()).map((s) => s.path),
    // current editions only; past per-year pages stay reachable but are not promoted
    ...evs.filter((e) => !e.isPast || e.isCurrent).map((e) => e.path),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...new Set(paths)].map((p) => `  <url><loc>${SITE.url}/${p}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
