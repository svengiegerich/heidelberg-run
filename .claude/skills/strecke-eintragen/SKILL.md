---
name: strecke-eintragen
description: Add or change a running route (Strecke) on heidelberg.run, including its title. Use when a GPX file or route suggestion comes in, when a route needs a name, or when route details (quote, tip, runner) change.
---

# Add or change a route

Rules: "Routes (Strecken)" and "Naming routes" in `AGENTS.md`. Data: `src/content/routes/<id>.yaml` and
`public/strecken/<id>.gpx`.

1. **Clean the GPX.** Keep only latitude, longitude and elevation. Remove heart rate, cadence, timestamps and device
   data. Look for straight lines across gaps (paused watch) and close them along real OpenStreetMap paths.
   Start and finish must be a public place, never someone's home: cut the track if needed.
2. **Know the route before naming it.** Follow the track on OpenStreetMap and list the places it really passes:
   landmarks, farms, valleys, bridges, named paths, districts, the farthest point. Compare with the existing routes:
   what does only this one have?
3. **Name it** (see "Naming routes"): write down about five candidates of different patterns, drop those that fail a
   rule, take the best one. Decide yourself and mention one alternative in the PR; do not ask about every title.
   A title from the runner wins if it passes the rules; otherwise adjust it as little as possible.
4. **Fill in the fields.** `area` adds what the title does not say. `why` and `tip` only in the runner's words, leave
   them out until they have sent them. `color` must differ from routes that share a stretch.
   `surface_mix` from OpenStreetMap: only roads from `tertiary` upwards count as `strasse`.
5. `<id>`: short, from the title, no "loop" for new files. It never changes afterwards, even if the title does.
6. Run `npm run check && npm run build && npm run test:urls`, look at the overview map on a phone-sized screen, open a
   PR and merge after green CI.
