# 71. Training for later life

Date: 2026-12-17. Status: accepted.

## Context

The Body area counted endurance, strength and mobility for the week, but not what
they are for. Outlive asks for balance, a VO2 max goal and a picture of the life
you want at 80; Spark asks for a short burst of movement before hard thinking.

## Decision

- **Balance, the burst and the intervals are routines** in `core/calm/routines.ts`,
  beside the stretches, so they share one timer. `routineKind` says what each
  counts as: the burst and the intervals are endurance, balance is mobility.
- **The stretch page lists only the gentle ones.** The other two open from Focus
  and Body, where they are useful, with `/stretch?routine=…`.
- **VO2 max comes only from Health Connect; a person sets just the goal.** Typing a
  reading in was built first and taken out before release: a measured figure should
  come from what measured it. The app does not estimate it and gives no age tables
  or verdicts.
- **"At 80" is a note of one line,** like what is enough (ADR 67), and both now
  share `OneLineNote`.

## Consequences

- Without an Android phone that reads Health Connect there is a goal but no reading.
- The goal syncs and is in the export file. An import fills it in only when there is none.
- Older versions of the app ignore the new note and keep it.
