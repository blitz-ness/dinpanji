# 12. Importing from other habit apps

Date: 2026-12-13. Status: accepted.

## Context

People who move to Dinpanji usually have months or years of history in another app. Losing it makes switching hard, and a streak that starts at zero again is discouraging. Dinpanji's own export (ADR 11) also needs a way back in, for moving between installs without sync.

## Decision

**One button, many formats.** Settings has "Choose a file to import" under the export buttons. It reads:

- Dinpanji's own JSON export, with everything it keeps (habit details, every device's check-ins, rest days and weekly reviews), and its CSV export.
- Loop Habit Tracker's CSV export, as the zip file Loop shares or as its `Checkmarks.csv`. `Habits.csv`, when present, gives each habit's type, unit, target and whether it is archived.
- Habitify's CSV export.
- Any CSV with a date column and a habit column (one row per habit per day), or a date column followed by one column per habit, as people keep a tracker in a spreadsheet.
- Any JSON list of habits that each carry a list of days, such as `{ "habits": [{ "name": "Read", "records": [{ "day": "2026-12-01", "done": true }] }] }`.

docs/importing.md lists the columns and values each reader understands.

**Read, show, then save.** The file is read into a plan, and the app shows what it found: how many habits and days, from which app, and the first and last day. Nothing is saved until the person taps Import.

**Only adds.** A habit with the same name as an existing one (ignoring case) is joined to it; others are added as new habits. A day that already has a check-in keeps it, and days after today are left out, so importing the same file twice changes nothing the second time. A habit's start day moves back to its first imported day, so the history counts in stats and strength. Imported days are this device's check-ins, so they sync like any others.

**Values.** Loop writes 2 for a day done by hand, 1 for a day it filled in for a habit that isn't daily, 0 for not done, 3 for skipped and -1 for unknown. Only 2 becomes a check-in, and 3 becomes a rest day. Loop keeps amounts in thousandths; a numeric column of whole numbers that reaches 1000 is read that way. Elsewhere, a time unit (seconds, minutes or hours) makes a minutes habit, amounts above 1 make a count with the usual daily amount as its target, and anything else is a plain check. Dates may be `2026-12-01`, `2026/12/01`, `20261201` or `01/12/2026`; for the last, the whole column decides whether the day or the month comes first.

**Limits.** A file over 30 MB, a zip that unpacks to over 60 MB, or more than 500,000 rows or 200 habits is refused. Only CSV and JSON files inside a zip are unpacked.

**Size.** The readers and the zip library (fflate) load only when a file is chosen, so they add nothing to the web app's first load. The picker is expo-document-picker.

## Trade-offs

- The match by name is only a first guess; see the update below.
- Habit kinds that only Dinpanji has, such as habits to break, can't be inferred from other apps and arrive as plain checks.
- Loop's thousandths are inferred, because its export doesn't say which it uses. The preview shows the totals before anything is saved.
- A date written with a time in UTC is read as that UTC day.
- Imported history counts toward the pet's growth, as the person's own past effort.

## Update, 17 December 2026: choose and match

- The preview lists every habit with its days. The person picks which to bring in, and whether each becomes a new habit or joins one of theirs. A matching name is the starting choice. Everything in a Sirel export that belongs to no habit has one switch.
- Two habits can measure in different units. When they do, the share of the day's target is kept, because glasses can't be turned into minutes. An unknown unit on either side keeps the amount as it is.
- Choices aren't remembered. Importing the same file again with other choices can add the same days to another habit.
- A dialog says what came in, or that there was nothing new.
