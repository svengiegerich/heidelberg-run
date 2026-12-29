# AGENTS.md

Guidance for AI coding agents working in this repository. `CLAUDE.md` imports this file.

## Project

heidelberg.run is a non-commercial running calendar for Heidelberg and surroundings (about 50 km):
upcoming races, running groups (Lauftreffs), series and running shops. Design mobile-first.
Credibility beats completeness: a wrong date is worse than a missing race.

## Language

- Website content is German.
- Everything else is English: code, comments, commit messages, branch names, pull requests, issues and review comments.

## Stack

- [Astro](https://astro.build) static site, plain CSS (`src/styles/global.css`), Leaflet for maps, no UI framework.
- Basemaps: all maps use `src/lib/basemap.ts`: OpenFreeMap "Liberty" vector style via MapLibre, lazy-loaded when a map scrolls into view, with OSM Standard raster tiles as fallback. No other tile providers.
- Data lives in `src/content/` as YAML; schemas in `src/content.config.ts`.
- `build.format: 'preserve'` keeps legacy URLs: `foo.astro` → `foo.html`, `foo/index.astro` → `foo/index.html`.
- Hosting: GitHub Pages via `.github/workflows/publish.yml` (push to `main`, manual, daily rebuild at 00:15 UTC so past events move to the archive).
- Analytics: GoatCounter (cookieless). Do not add other trackers or third-party scripts.

## Commands

```sh
npm ci
npm run dev          # local dev server
npm run check        # astro check (types) + scripts/validate-data.mjs (data rules)
npm run build        # static build into dist/
npm run test:urls    # every URL of the old site still exists (page or redirect)
npm run test:smoke   # mobile smoke test + screenshots in test-results/ (needs playwright browser)
```

Run `check`, `build`, `test:urls` before every PR. Set `BUILD_DATE=YYYY-MM-DD` to build as of another day.

## Data

| Path | Content |
| --- | --- |
| `src/content/events/<year>/<year>-<name>.yaml` | one race edition per file |
| `src/content/groups/<name>.yaml` | Lauftreffs and run clubs |
| `src/content/shops/<name>.yaml` | running shops |
| `src/content/tags.yaml` | allowed tags (whitelist) |
| `src/content/series.yaml` | race series / cups |
| `src/content/redirects.yaml` | manual redirects for removed URLs |
| `src/content/routes/<name>.yaml` + `public/strecken/<name>.gpx` | running routes (Strecken), see below |

Event fields: `name`, `key`, `date` (`YYYY-MM-DD`), `date_end`, `date_text` (only with `status: temp`),
`status` (`abgesagt` | `temp` | `spezial` | `obsolete`), `notice` (shown as warning; not for registration status such as "ausgebucht", too much upkeep), `url`,
`description`, `meeting_point`, `location`, `coords` (`[lat, lon]`, 5 decimals), `tags`, `series`,
`links` (`label` + `url`), `internal` (`source`, `notes`; never rendered).

### Rules for adding or changing events

1. **Scope:** within 50 km of Heidelberg centre (49.3988, 8.6724). Up to 65 km only for special or large events. Never more.
   Yes: road, trail, mountain, cross, ultra, track races, triathlon/duathlon, company, charity and community runs.
   No: virtual runs, children-only runs, Sri Chinmoy events (Self-Transcendence races, srichinmoyraces.org).
   Only runs open to the public. No club-internal runs ("vereinsintern", members only): check the organiser's page for
   such a note before adding a run. Public community runs hosted by a run club are fine.
   Company runs (Firmenläufe) only in the Rhein-Neckar region, not in Karlsruhe, the Palatinate south of Speyer or Worms.
   The goal is every relevant race, not as many races as possible: when in doubt about relevance, leave it out.
   Exception: selected cycling events as cross-training, only when the maintainer asks for them; tag `radsport`.
2. **Proof:** a date counts only if the organiser or its registration platform (runtix, LADV, raceresult with open
   registration) states it. Running calendars (runme, hdsports, Runner's World, …) are never proof.
   Never derive a date from last year or from a rule ("always the 2nd Sunday").
   **Finding gaps:** running calendars are candidate sources only. Use running.life
   (`https://running.life/laufkalender/deutschland/baden-wurttemberg/heidelberg?distance=50`) and runme to find races
   we miss, then check every hit with the organiser before adding it. running.life marks dates it only expects
   ("Erwartet"); those are never more than a hint. `node scripts/race-candidates.mjs` lists running.life races missing
   here (run it locally or from a normal browser session: running.life blocks GitHub Actions and cloud IPs).
3. **Unclear** → keep the file with `status: temp` (not published). Month only → `date_text: "Juli 2027 (Tag offen)"`.
4. Record proof in `internal.source` (URL) and a note `"Geprüft TT.MM.JJJJ"` in `internal.notes`.
5. **key** links editions across years and gives the stable URL `/event/<key>/`. Copy it exactly from last year's file.
   Never change an existing key or file name: URLs depend on them. If unavoidable, add a redirect.
6. **description** and **meeting_point:** see "Writing descriptions" below. Fill `meeting_point` whenever the
   organiser names the start/finish or venue.
7. **tags:** always `5km`, `10km`, `halbmarathon`, `marathon` when offered; type tags `traillauf`, `berglauf`,
   `crosslauf`, `triathlon`, `duathlon`, `bahn`, `ultramarathon`. New tags only via `tags.yaml`.
   No walking tag (dropped: rarely stated clearly by organisers, small audience).
   Unlike dates, distance and type tags may be taken from last year's edition until the new call for entries
   (Ausschreibung) is out; re-check them then.
8. Do not delete past events: they keep their URLs and search traffic. Use `status: obsolete` for entries that were
   wrong; their URL then redirects to the start page.

Missing coords: run the "Geocode events" workflow (manual). It geocodes meeting point or town via OpenStreetMap,
notes the source in `internal.notes` and pushes to `claude/geocode`; open a PR from there. Exact start coordinates
from the organiser beat town centres.

`npm run check` enforces the schema, the tag/series whitelist, the radius, file naming, duplicate keys and the
description style rules below. Warnings (missing coords, > 50 km, description hints) must be looked at, not ignored.

### Writing descriptions

Free texts (`description` of events, groups and shops) are shown on cards, event pages and in search results.
They must be factual and consistent in spelling, but not identical in structure: no fixed template.

**Events.** Max. 120 characters. Only what name, date, place and tags do not already say, in this order:
1. Course: distances without a tag of their own, with hm for mountain/trail (`8,7 km / 510 hm`).
2. At most one special feature: format (evening run, relay, laps, hours), championship, course character, setting.
Leave it empty rather than vague. Never add a description just to fill the field.

Does not belong in the description:
- start, finish, venue, start time → `meeting_point`
- organiser, anniversary or edition number, "neu" (wrong next year), registration, prices
- anything the name, `location` or tags already say
- side programme (children's runs) as the only content; walking (not covered)

**meeting_point** starts with a label: `Start/Ziel: <place>`, `Start: <place>, Ziel: <place>`,
`Start: 10 Uhr, <place>`, `Treffpunkt: <place>` or `Veranstaltungsort: <place>` (only when the start is unknown).

**Groups and shops.** One short phrase: who it is for, what kind of training or offer. Must add something
beyond the name ("Lauftreff in Rohrbach" for "Rohrbacher Lauftreff" adds nothing). Name and link usually suffice:
no times, meeting points or prices (they change too often); leave it empty rather than pad it.

**Tone.** Noun phrases, German, factual. No marketing or superlatives (schönste, einzigartig, Highlight, Event),
no exclamation marks, no emojis, no direct address (du, ihr, Sie), no full stop at the end.

**Spelling.** Decimal comma (`8,7 km`), space before units (`5 km`, `350 hm`), thousands separator (`2.300 hm`),
`×` for relays (`Staffel 4 × 2,5 km`), "Kinderläufe" for children's and youth races, "Staffel" for relays.
Clauses are joined with a comma; vary the wording ("dazu", "auch", "mit") instead of starting every text the same way.

| Good | Not good | Why |
| --- | --- | --- |
| `8,7 km / 510 hm` | `Berglauf mit tollem Ausblick!` | facts instead of marketing |
| `Abendlauf, auch Staffel 4 × 2,5 km` | `Start/Ziel: FRANKLIN Field` | venue goes into `meeting_point` |
| `3 Stunden auf einer 1,4-km-Runde, einzeln oder im Team` | `Jubiläumsausgabe` | says what is special, stays true |
| `Im Rahmen des Mathaisemarkts` | `Veranstalter: SV Rohrbach` | organiser is not a feature |

`npm run check` fails on: > 120 characters, `!`, emojis, final full stop, `5km`, `8.7 km`, `4x400`, direct address,
marketing words. It warns on: start/finish/time, organiser, "neu"/"Jubiläum", walking, text that only repeats the
name, and `meeting_point` without a label. Past events are not checked.

## Routes (Strecken)

Favourite loops of local runners, at `/strecken.html` and `/strecke/<name>/` (noindex and not in the menu until
there are enough routes). Each route is a YAML file plus a GPX track with the same name; length and ascent are
computed from the GPX at build time.

- Only loops (start = finish), as little road with car traffic as possible. `npm run check` enforces the loop.
- `why` and `tip` are the runner's own words, only shortened or corrected. Never write them yourself;
  leave both out until the runner has sent them.
- `by.name` and `by.note` only with the runner's consent; a title like "Sieger Heidelberg-Halbmarathon 2024"
  only when it is verifiable in a results list.
- `name`: see "Naming routes" below. File names (and so the URLs) never change when a title does.
- `by.note`: club without the town when it is obvious (`TSG 78`).
- Start at a public place (bench, bridge, stop), never at someone's home.
- Optional fields: `area` (districts or landmarks, shown under the name), `color` (one of the palette in
  `src/lib/routes.ts`; pick one that no route with a similar look uses), `features` (`longrun` for routes meant
  for long runs, `raus` for routes that reach a neighbouring town, not for a few metres across the city limits), `surface_mix` (percent per class `asphalt`, `weg`, `trail`, `strasse`, derived from OpenStreetMap
  along the track, never guessed).
- Overview map: must work for any number of routes, so never place or order anything by hand for the current ones.
  Longest route at the bottom, shared stretches dashed so every colour shows (`src/lib/overlap.ts`), labels only
  where there is room (more appear when zooming in), one marker per shared start.
- Draw every track point on maps; never thin a track for display (it cuts corners off real paths).
- Tracks are drawn on OpenStreetMap (ODbL attribution on the page); never copy tracks from Komoot or Strava.
  A runner's own GPX export is fine.

### Naming routes

A title tells a local where the route goes. Test: **could it also fit another route in Heidelberg? Then it is too
vague.** Agents choose the title themselves with these rules instead of asking each time.

1. Name at least one real place on the track that locals know: landmark, farm, valley, bridge, named path, summit,
   neighbouring town. Prefer what only this route has, usually its farthest point or its highlight.
2. At most 32 characters (labels on the map), two to five words.
3. German. No "Loop", "Runde", "Tour", "Strecke", "Route", "Lauf" (all of them are), no distances, no runner names,
   no superlatives or marketing.
4. Vary the pattern and the first word. Look at all existing titles first; do not start several with the same word.
5. Only places the track really passes, checked on OpenStreetMap. `area` then adds the wider surroundings.

| Pattern | Example |
| --- | --- |
| Destination | `Zum Pleikartsförster Hof` |
| Two places | `Abtei Neuburg und Mausbachtal` |
| Via | `Über Ladenburg nach Schriesheim` |
| Along something | `Am Neckar nach Ladenburg` |
| Picture or play on words with a local reference | `Von Brücke zu Brücke` (between two Neckar bridges) |

Too vague: `Raus in die Felder`, `Durch vier Orte`, `Waldrunde`, `Feierabendrunde`.
`npm run check` fails on forbidden words, length and duplicates and warns when too many titles start with the same word.

## Start page filters

`src/components/Filters.astro` (start page and `/map.html`): radius chips, then "Was?" chips.
Distances and terrain (trail, mountain, cross) are OR within a group and AND with each other ("10 km on trails");
formats (relay, triathlon, …) are OR with everything, because combinations like "marathon relay" barely exist.
A main chip needs at least 5 upcoming events; all other tags with upcoming events (ultra included) sit behind "Mehr".
Tag pages (`/tag/<tag>.html`) exist regardless.

## URLs and SEO

- Never break a URL. `tests/fixtures/legacy-urls.txt` lists all URLs of the old site; `test:urls` must stay green.
- Current edition of a race: `/event/<key>/`. Other editions: `/event/<year>-<name>.html`. Old per-year URLs of
  the current edition become redirect pages automatically (`src/pages/[...legacy].astro`).
- Titles and descriptions of event pages contain name, year, date, place and distances (main driver of clicks).

## Pull requests

- Agents open a pull request for every change and merge it themselves once CI is green. No review is required.
- Exception: changes to deployment, hosting, analytics or the URL scheme need the maintainer's OK before merging.
- Data PRs: one PR per batch of events, PR description lists each added/changed event with its proof URL.
- UI PRs: attach or reference the mobile screenshots from the CI artifact.

## Consistency

Consistency matters as much as correctness. Before adding or changing an entry, look at existing entries of the
same kind and follow their pattern (naming, wording, description length, tags, field order).

- Names: the common short name, without legal forms (`e.V.`, `GmbH`) or prefixes like "Lauftreff" when the
  club name says enough. Clubs as `<Verein> <Ort>` (e.g. `TSG 78 Heidelberg`, `SV Nikar Heidelberg`).
- Town names spelled out in full; same spelling everywhere (names, `location`, descriptions).
- When you notice an inconsistency in existing data, fix it in the same PR or mention it in the PR description.
- Changing a display name is fine; never change a file name or key for consistency alone (URLs depend on them).

## Don'ts

- No generic AI-written texts (tips, route descriptions). Content comes from the maintainer or is confirmed by them.
- No cookies, no new third-party requests, no CSS framework.
- Do not reintroduce Google Sheets or Google Forms.
