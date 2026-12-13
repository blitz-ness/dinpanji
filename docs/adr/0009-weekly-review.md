# 9. Weekly review

Date: 2026-12-13. Status: accepted.

## Context

The plan asks for a guided review of about three minutes each week: wins, misses, making a habit bigger or smaller, and one thing to focus on next week. Finishing it should also write a page in the pet's journal.

## Decision

**Which week.** The review covers the last full week, using the week start that the device's calendar uses (Monday by default). It is offered on Today from the first day of the new week until it is done, and only when at least one habit was active in that week.

**Wins and misses.** For each habit active in the week, the share of planned days done decides the verdict: 80% or more is a win, under 50% is a miss, and anything between is steady. Archived habits and habits started after the week are left out. These are pure functions in `src/core/habits/review.ts`, tested like the rest of the core.

**Bigger or smaller.** The review only suggests; the person taps to apply a change.

- A habit done every planned day can grow by about 10% (at least one more), or one more time a week or month.
- A missed habit shrinks to about three quarters (at least one less), or one fewer time a week or month. A habit already at its smallest points to its tiny version instead.
- Steady habits are left alone, because small, regular wins matter more than a perfect score.

**Stored data.** One row per week in a new `reviews` table, keyed by the week's start day: `{day, oneThing, note}`. Keying by week means that a review edited on two devices merges into one row, and the newest edit of each field wins, as with every other table. Text is cut to 120 characters for the one thing and 500 for the note when it is read back.

**On Today.** While a review is due, Today shows a card that opens it. Once a review is saved, Today shows that week's one thing at the top until the week ends.

**The pet.** Each saved review adds a journal page for the day it was finished, naming next week's one thing when there is one. The home decoration that the plan also mentions is left for later.

## Trade-offs

- The thresholds (80% and 50%) are fixed for now; a setting can come later if people ask for one.
- A review can only be done for the last week, not for older weeks that were skipped.
- The suggestions change the habit itself, so past weeks are scored against the new target from then on, as with any other edit.
