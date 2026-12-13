# 14. A focus timer that keeps sessions as synced rows

Date: 2026-12-13. Status: accepted.

## Context

Deep Work asks for a count of hours spent on undistracted work, and a score you can see. Minutes habits already record time, but only as a daily total, so there was nothing to time a block of work with and no record of how many deep hours a week adds up to.

## Decision

The app gets a focus timer at `/focus`, with a scoreboard of deep minutes for today, this week, the best week, and the last eight weeks.

- **A run is local.** The timer that is going lives in this device's local storage, not the synced store, so it survives the app being closed and never fights with another device's timer. It stores the start, the planned length and the time spent paused, so the remaining time is always worked out from the clock rather than counted down.
- **A session syncs.** When a run ends, the whole minutes focused become one row in a new `focus` table, with the id `device|start`, so the same session arriving twice is one row. The session's day is the day it started.
- **Minutes habits fill themselves.** A session on a minutes habit also adds its minutes to that habit's check-in for the day, through the same code as the + button. Count and check habits aren't offered, because their units aren't minutes.
- **The end is always saved.** The run is cleared before the session is logged, so a second screen watching the same run finds nothing to log twice. A run that ends while the app is closed is saved the next time the app opens.
- **Phones ring.** Starting a run schedules one local notification at its end, which pausing cancels and resuming moves. Changes to habit reminders no longer clear every scheduled notification, only the reminders. The web app can't ring once its tab is closed, and says so.
- **Export and import** carry focus sessions in the JSON file as `focusSessions`. The field is additive, so the export version stays 1 and older files still import.

## Trade-offs

- A session shorter than a minute is not kept.
- Deleting a habit keeps its focus sessions as plain focus time, so the deep-hours score doesn't drop.
- The shutdown ritual from the same book comes later, as a routine template.
