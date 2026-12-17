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
- **A VO2 max reading from Health Connect wins over one typed in.** Most people
  read it off a watch the app can't see, so typing it is allowed. The app does not
  estimate it and gives no age tables or verdicts.
- **"At 80" is a note of one line,** like what is enough (ADR 67), and both now
  share `OneLineNote`.

## Consequences

- The typed VO2 max and its goal sync but, like height and weight, are not in the
  export file.
- Older versions of the app ignore the new note and keep it.
