import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum als JJJJ-MM-TT');
const link = z.object({ label: z.string().min(1), url: z.url() });
const coords = z.tuple([z.number().min(47).max(51), z.number().min(6).max(11)]);
const slugId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'nur a-z, 0-9 und Bindestriche');

const baseId = ({ entry }: { entry: string }) =>
  entry.replace(/\\/g, '/').split('/').pop()!.replace(/\.ya?ml$/, '');

const listing = {
  name: z.string().min(1),
  name_old: z.string().optional(),
  key: slugId.optional(),
  seo_title: z.string().optional(),
  /** abgesagt: shown struck through; temp: unconfirmed, not published; spezial: highlighted; obsolete: not published, URL redirects to start page */
  status: z.enum(['abgesagt', 'temp', 'spezial', 'obsolete']).optional(),
  /** free text shown as a warning (e.g. "ausgebucht") */
  notice: z.string().optional(),
  url: z.url(),
  description: z.string().max(200).optional(),
  meeting_point: z.string().optional(),
  location: z.string().optional(),
  coords: coords.optional(),
  tags: z.array(slugId).default([]),
  series: z.array(slugId).default([]),
  links: z.array(link).default([]),
  /** internal notes: never rendered */
  internal: z
    .object({ source: z.string().optional(), notes: z.array(z.string()).default([]) })
    .optional(),
};

const events = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/events', generateId: baseId }),
  schema: z
    .object({
      ...listing,
      date: isoDate.optional(),
      date_end: isoDate.optional(),
      /** only for unconfirmed (temp) entries, e.g. "Juli 2027 (Tag offen)" */
      date_text: z.string().optional(),
    })
    .refine((e) => e.date || (e.date_text && e.status === 'temp'), {
      message: 'date fehlt (date_text nur bei status: temp erlaubt)',
    }),
});

const groups = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/groups', generateId: baseId }),
  schema: z.object({ ...listing, kind: z.enum(['verein', 'community', 'runclub', 'parkrun', 'shop']).default('community') }),
});

const shops = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/shops', generateId: baseId }),
  schema: z.object({ ...listing, kind: z.enum(['shop', 'diagnostik']).default('shop') }),
});

const tags = defineCollection({
  loader: file('src/content/tags.yaml'),
  schema: z.object({ id: slugId, name: z.string(), description: z.string().optional() }),
});

const series = defineCollection({
  loader: file('src/content/series.yaml'),
  schema: z.object({
    id: slugId,
    name: z.string(),
    description: z.string().optional(),
    links: z.array(link).default([]),
  }),
});

/** running routes submitted by local runners; the track lives in public/strecken/<id>.gpx */
const routes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/routes', generateId: baseId }),
  schema: z.object({
    name: z.string().min(1),
    /** who suggested the route; shown with their consent only */
    by: z.object({
      name: z.string().min(1),
      /** e.g. club or a verified result ("Sieger Heidelberg-Halbmarathon 2024") */
      note: z.string().optional(),
      /** file in public/strecken/personen/, only with the runner's consent */
      photo: z.string().optional(),
    }),
    start: z.object({ label: z.string().min(1), coords }),
    area: z.string().optional(),
    features: z.array(z.enum(['flach', 'huegelig', 'wald', 'longrun', 'raus', 'beleuchtet'])).default([]),
    surface: z.string().optional(),
    /** route colour on cards and maps */
    color: z.enum(['blau', 'gruen', 'petrol', 'orange', 'beere', 'dunkel']).default('blau'),
    /** share of the route per surface class in %, derived from OpenStreetMap (asphalt, weg, trail, strasse) */
    surface_mix: z
      .object({ asphalt: z.number().min(0).max(100).optional(), weg: z.number().min(0).max(100).optional(), trail: z.number().min(0).max(100).optional(), strasse: z.number().min(0).max(100).optional() })
      .strict()
      .optional(),
    /** why the runner likes it, in their own words (lightly edited); left out until they have sent it */
    why: z.string().min(1).optional(),
    tip: z.string().optional(),
    added: isoDate,
  }),
});

export const collections = { events, groups, shops, tags, series, routes };
