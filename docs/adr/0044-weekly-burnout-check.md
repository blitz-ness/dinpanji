# 44. A weekly burnout check as the model's label

Date: 2026-12-14. Status: accepted.

## Context

The burnout forecast needs something to learn from. Work load alone says
how heavy work is, not how it feels. Validated burnout scales are the usual
label in research (WRSD, GLOBEM), but some are licensed: the Maslach Burnout
Inventory is sold per use and the Burnout Assessment Tool is copyrighted.

## Decision

- **The work scale of the Copenhagen Burnout Inventory** (Kristensen,
  Borritz, Villadsen and Christensen, Work & Stress 2005), seven questions.
  Its publisher, Denmark's National Research Centre for the Working
  Environment (NFA), offers the scales as a free download, and the scales
  carry no licence terms or fee. The app credits the source on the check.
  The Bangla wording is our own translation and is marked as not validated.
- **Scoring as in the PUMA study:** answers score 100, 75, 50, 25 or 0, the
  last question is reversed, the score is the mean of the answered questions,
  and fewer than four answers gives no score. Bands: under 50 low, 50 to 74
  moderate, 75 to 99 high, 100 severe; 50 or more counts as high burnout
  (`src/core/balance/cbi.ts`).
- **Weekly, a day early allowed.** A second check on the same day replaces
  the first. The newest 104 checks are kept, in the synced `burnoutChecks`
  table keyed by day.
- **A one-tap "how drained today?"** (five levels) in the synced `drained`
  table, for the days between checks. It is optional.
- **Never a diagnosis.** The screen says so, and from a high score it points
  to a doctor or counsellor.
- **Where it shows:** a Balance screen (check, today's tap, the week's work
  load, past checks) and a Today card while Work-life balance is on. Both
  load on demand, outside the first load.

## Consequences

The forecast (next step) gets a weekly 0 to 100 label and a daily drained
signal. Someone who skips checks still gets the work-load picture, but no
forecast until there are enough checks.
