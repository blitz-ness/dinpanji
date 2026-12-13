# 16. Break-a-habit mode

Date: 2026-12-13. Status: accepted.

## Context

A habit of the "break a habit" kind could only be checked in on days the person held back. Atomic Habits and The Power of Habit both say that the way out of a bad habit runs through its cue: notice the urge, see what set it off, and make the cue less visible. A single daily tick says nothing about urges, slips or what sets them off, and a counter that resets to zero after a slip can make people give up.

## Decision

- **Urges are their own table.** `urges` holds one row per urge, keyed by device and time, with the habit, the day, whether it was a slip, and an optional trigger from a short fixed list (stress, boredom, tiredness, people, a place, something else). Rows only get added, so two devices never fight over one row, and the table syncs, exports and imports like the others.
- **A slip clears that day's check-in.** Logging a slip removes the day's "held back" check-in in the same change, so every device agrees the day had a slip.
- **Numbers come from the rows.** `quitStats` in `src/core/habits/urges.ts` works out the days since the last slip, the longest run since the habit started, this week's urges let pass and slips, the part of the day urges come most, and the most common trigger. Nothing is stored twice.
- **Kind words only.** A slip is one day, not the end of a run. The card says "never miss twice" and shows the longest run next to the current one, so a slip never wipes out what was built. The pet doesn't react to slips.

## Trade-offs

- The trigger list is fixed, so people can't name their own triggers yet.
- Undoing a slip removes the slip but doesn't bring back a check-in that the slip cleared.
