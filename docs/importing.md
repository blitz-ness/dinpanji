# Importing your history

**Settings > Your data > Choose a file to import** brings in history from another habit app or from a Sirel export. The app lists what it found before saving anything:

- **Pick the habits** you want. Each shows how many days it has and from when to when. A Sirel export also has a switch for everything that isn't a habit.
- **Goes into** says where a habit's days end up. One with the same name as yours joins it; tap the line to make a new habit instead, or to join any habit you have.
- A message at the end says what came in.

Importing only adds. Days you already have stay as they are, and importing the same file again with the same choices adds nothing. If you join a habit that counts in another unit, the share of the day's goal is kept: 4 of 8 glasses becomes half of your goal. In a habit you only tick, a day that reached its goal is done and a smaller one counts as the small version.

## Loop Habit Tracker

In Loop, open **Settings > Export as CSV** and save or share the zip file to your phone. Choose that zip file in Sirel. You can also choose `Checkmarks.csv` from inside it. Loop's `Scores.csv` holds scores, not check-ins, so it can't be imported on its own.

Days Loop marks as done become check-ins, and skipped days become rest days. Days Loop filled in by itself, for habits that aren't daily, are left out.

## Habitify

In Habitify, export your data as CSV and choose that file. Completed days become check-ins, skipped days become rest days, and partly done counts keep their amount. Time units become minutes habits.

## Sirel

Both exports from **Settings > Your data** can be imported. The JSON file brings back everything, including each habit's details, your weekly reviews, your focus sessions, the urges you logged, your daily one things, your daily check-ins, your life compass, your planned tasks and inbox, the movement, breathing and rest days from body and rest, your attention days and pull notes, your evening answers and undone list, your money look backs, your books with their highlights and reading days, your gentle seasons, your people with the times you were in touch, your book notes, your dopamine resets and the flow rating of each focus session. A season that overlaps one you already have is left out. Life areas join one with the same name, and a year or quarter that already has an aim keeps it.

## A spreadsheet or another app

Save it as CSV (comma, semicolon or tab separated) in one of these shapes. Column names can be in any order and any case.

One row per habit per day:

| date       | habit | done | amount |
| ---------- | ----- | ---- | ------ |
| 2026-12-01 | Read  | yes  |        |
| 2026-12-01 | Water |      | 6      |

- **date** (or day): the day.
- **habit** (or name, title, task): the habit's name.
- **done** (or completed, status): yes, true, 1, x, ✓, done or completed for a day done; skipped for a rest day. Without this column, every row counts as done, unless there is an amount column: then a row with no amount doesn't count.
- **amount** (or value, count, quantity, total): how much, for habits with a number.
- Optional: **unit**, **target**, **kind** (check, count, minutes or avoid), **tiny** and **rest day**.

Or a date column and one column per habit, with a mark or a number in each cell:

| date       | Read | Water |
| ---------- | ---- | ----- |
| 2026-12-01 | x    | 6     |
| 2026-12-02 |      | 8     |

JSON works too: a list of habits, each with a name and a list of days, where a day is a date or an object with a `day` or `date` and optional `done` and `amount`.

Dates can be written `2026-12-01`, `2026/12/01`, `20261201`, `01/12/2026` or `12/01/2026`. For the last two, the other dates in the file decide whether the day or the month comes first.

## What isn't kept

Reminders, schedules, notes and colours from other apps aren't imported. Habits are daily until you change them. A habit with another name than yours arrives as a new habit unless you join it to one under **Goes into**.
