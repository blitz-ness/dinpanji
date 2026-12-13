# 11. Exporting your data

Date: 2026-12-13. Status: accepted.

## Context

Dinpanji keeps your data on your devices and in your own Drive, with no server of ours. You should still be able to take it anywhere, read it without the app, and look at it in a spreadsheet. The plan lists export to JSON and CSV for this.

## Decision

**Two files.** Settings offers two buttons under "Your data".

- **JSON, everything.** One file with habits, every device's check-ins, rest days, weekly reviews and settings. It starts with `"format": "dinpanji-export"` and `"version": 1`, so a later version can import it and tell it apart from other files. Lists are sorted by day, so two exports of the same data are the same file.
- **CSV, daily totals.** One row for each habit on each day that has a check-in or a rest day, with the total from all devices: `date, habit, kind, amount, target, unit, tiny, done, rest_day`. Rows are sorted by date, then by the habit's place in the list. The file starts with a byte-order mark so that spreadsheets read Bangla names as UTF-8.

**Plain text.** Exports are never encrypted, even when sync encryption is on, because the point is a copy you can read anywhere. The JSON file holds device ids, which are random and say nothing about you.

**Safe in spreadsheets.** A text cell that starts with `=`, `+`, `-`, `@`, a tab or a return gets a leading apostrophe, so a spreadsheet shows it as text instead of running it as a formula.

**Saving.** On Android and iOS the file is written to the app's cache and handed to the system share sheet, where it can be saved to Files, Drive or sent anywhere. On the web it downloads. The building is pure functions in `src/core/export/export.ts`, tested like the rest of the core; only saving the file differs by platform.

## Trade-offs

- There is no import yet. The JSON format is versioned so import can come later without guessing.
- The share sheet leaves a copy in the cache until the system clears it.
