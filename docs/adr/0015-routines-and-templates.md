# 15. Routines with steps, and ready-made habits

Date: 2026-12-13. Status: accepted.

## Context

Deep Work recommends ending each workday with the same shutdown ritual: check for anything urgent, capture every open task, plan tomorrow, then say that the day is over. A ritual like that is one habit with a few steps, and a plain check habit can't hold the steps. Starting it from a blank form also asks a lot of someone who has only read the idea.

## Decision

- **A habit can have steps.** `Habit.steps` holds up to 8 short steps, saved in the habit's row as JSON like its reminders, so it syncs, exports and imports with the habit. Older rows have no steps and read as an empty list.
- **Ticks stay on the device.** A day's ticks are kept in local storage for that day only and start clean the next day. Ticking the last step checks the habit in for the day, and that check-in syncs like any other. Unticking a step doesn't undo the check-in, which the Today screen can still do.
- **Ready-made habits.** `src/core/habits/templates.ts` lists templates by id, with their emoji, time of day, kind, schedule, number of steps and a suggested reminder. Their words come from the translation files under `templates.<id>`, so a template is filled in the person's language. The new-habit screen shows the templates above the form; choosing one fills the form, which can be changed before saving. The first template is the evening shutdown.

## Trade-offs

- Ticks made on one device don't show on another; only the finished check-in does.
- A template's words are copied into the habit when it is saved, so changing the language later doesn't translate a habit that already exists.
