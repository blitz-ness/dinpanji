# 17. The daily one thing

Date: 2026-12-13. Status: accepted.

## Context

The weekly review already asks for one thing to focus on next week. The ONE Thing asks the same question for each day: which one task would make everything else easier or unneeded? Eat That Frog adds that the hardest task should be done first. Neither is a habit, because the task is different every day, so it doesn't fit the habits table.

## Decision

- **One row per day.** A new `daily` table is keyed by the day and holds the text, a frog flag and when it was done (`doneAt`, 0 while open). Each field is its own cell, so a frog tag set on one device and "done" set on another merge into one row.
- **On Today, at the top.** A card asks for today's one thing, with a chip to tag it as the frog. Once set, it shows the task with Mark done and Change. Marking it done makes the pet hop, like finishing a habit.
- **Carry over.** When today has no one thing and one from the last three days wasn't done, the card offers to carry it over. Nothing moves by itself.
- **Small numbers.** `dailyStats` in `src/core/daily/daily.ts` counts the days in a row with the one thing done, shown only once it is done, and the last week's picks, dones and frogs for later use. A missed day ends the run but is never shown as a failure.
- **It travels with the data.** One things are in the JSON export and import. Importing never replaces a day that already has one.

## Trade-offs

- Only one task a day, on purpose. People who want a list keep using their to-do app.
- The pet doesn't write a journal page for it yet.
