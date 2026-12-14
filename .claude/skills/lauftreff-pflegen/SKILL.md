---
name: lauftreff-pflegen
description: Add or update a running group (Lauftreff or run club) on heidelberg.run. Use when asked to add a Lauftreff, change its link or description, or check whether groups are still active.
---

# Add or update a Lauftreff

1. File: `src/content/groups/<sanitized name>.yaml` with `name`, `kind` (`verein` for clubs, `community` for
   Lauftreffs and run clubs), `url` (where the group posts its current dates: website, Instagram or Strava),
   `description` (one short phrase: who it is for or style; must add something beyond the name, see "Writing
   descriptions" in `AGENTS.md`), `tags`. No times, meeting points or coordinates:
   they change too often. Vereine are listed first.
2. Only open groups that newcomers can join. No private training groups, no commercial coaching offers.
3. Proof: the group's own website or social media profile. Note it in `internal.source` and add
   `"Geprüft TT.MM.JJJJ"` to `internal.notes`.
4. A group that has been inactive for more than 12 months: set `status: obsolete` (its URL then redirects to the
   Lauftreff list) instead of deleting the file.
5. Run `npm run check && npm run build`, open a PR `Data: update Lauftreff <name>`, merge after green CI.
