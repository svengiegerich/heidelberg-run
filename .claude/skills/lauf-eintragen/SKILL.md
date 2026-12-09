---
name: lauf-eintragen
description: Add, update or verify a race (Laufveranstaltung) on heidelberg.run following the proof and data rules. Use when asked to add a race, update a date, check races without next year's date, or process candidate races.
---

# Add or update a race

Follow the data rules in `AGENTS.md` ("Rules for adding or changing events"). Steps:

1. **Find existing editions:** `grep -ril "<name fragment>" src/content/events/` and look at last year's file.
   Reuse its `key`, `location`, `coords`, `tags`, `series` if still correct.
2. **Find proof:** open the organiser's site or registration platform (runtix, LADV, raceresult with registration).
   Running calendars are not proof. If the date is unclear, create the file with `status: temp`.
3. **Create the file** `src/content/events/<year>/<year>-<sanitized name>.yaml`
   (sanitized: lowercase, ä→ae ö→oe ü→ue ß→ss, everything else non-alphanumeric → `-`).
   Field order: name, key, date, date_end, status, notice, url, description, meeting_point, location, coords,
   tags, series, registration, links, internal.
4. **coords:** start/finish location, 5 decimals, from OpenStreetMap or the organiser's directions page.
   Note the source in `internal.notes`.
5. **internal:** `source: <proof URL>` and `notes: ["Geprüft TT.MM.JJJJ: <what was confirmed>"]`.
6. Run `npm run check && npm run build && npm run test:urls`.
7. Open a PR titled `Data: add <race> <year>` (or `Data: update ...`). The PR body lists every race with date and
   proof URL. Merge after green CI.

Never guess a date, never copy a date from a running calendar, never change an existing `key` or file name.
