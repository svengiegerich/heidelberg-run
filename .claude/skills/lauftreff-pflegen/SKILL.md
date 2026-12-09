---
name: lauftreff-pflegen
description: Add or update a running group (Lauftreff or run club) on heidelberg.run. Use when asked to add a Lauftreff, change its schedule or meeting point, or check whether groups are still active.
---

# Add or update a Lauftreff

1. File: `src/content/groups/<sanitized name>.yaml` with `name`, `schedule` (e.g. `Dienstag, 19:00`), `url`,
   `description` (one sentence: who it is for, pace or style), `location` (meeting point), `coords`, `tags`.
2. Only open groups that newcomers can join. No private training groups, no commercial coaching offers.
3. Proof: the group's own website or social media profile. Note it in `internal.source` and add
   `"Geprüft TT.MM.JJJJ"` to `internal.notes`.
4. A group that has been inactive for more than 12 months: set `status: obsolete` (its URL then redirects to the
   Lauftreff list) instead of deleting the file.
5. Run `npm run check && npm run build`, open a PR `Data: update Lauftreff <name>`, merge after green CI.
