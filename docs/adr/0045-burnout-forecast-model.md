# 45. A burnout forecast that learns each person's own pattern

Date: 2026-12-14. Status: accepted.

## Context

Burnout models built on one group of people travel badly: GLOBEM found
cross-dataset AUCs of 0.52 to 0.58 for depression detection from phones and
wearables, and the WRSD Garmin study reached about 0.66 from wearables
alone. The app has no server, so everything runs on the phone, and it only
has daily totals (ADR 0043) and the weekly check (ADR 0044).

## Decision

`src/core/balance/model.ts`, pure TypeScript:

- **Personal baselines.** Each input becomes a robust z-score (median and
  scaled MAD, clamped to ±3) against the person's previous 28 days. Inputs
  with fewer than 7 earlier days, and days a source said nothing, are
  unknown and leave strain alone.
- **A hidden strain level** (effort-recovery model). Meetings, time in work
  apps, long days, back-to-back meetings, work after hours, late screens and
  long stretches without a break push it up; sleep, movement, mood, energy
  and heart rate variability pull it down. Strain carries 0.84 of itself to
  the next day (a half-life of about four days). A one-dimensional Kalman
  filter keeps the level and its variance, and corrects it with the daily
  drained tap and the weekly check. Habits and time with people are left
  out for now.
- **Starting weights** follow the research size of each effect (detachment
  and exhaustion r = -0.36 in Wendsche & Lohmann-Haislah 2017 gives after-
  hours work the largest weight). Shared weights trained on public data can
  replace them (next step), the way ADR 0036 does for slips.
- **The person's own scale.** Check score = a + b × strain, with a and b from
  Bayesian linear regression on the person's checks (priors a 40 ± 15,
  b 15 ± 8, check noise 10 points), using the strain the filter had before
  each check.
- **Forecast.** Strain is rolled 14 days ahead with the meetings already in
  the calendar and every other input at the person's usual. The chance of
  a check of 50 or more comes from the forecast's spread. What-if runs cut
  meetings by 30%, take evenings off or take one working day off.
- **Reasons** are each input's share of what pushed strain up in the last 7
  days.
- **The gate.** No forecast before 7 days of data; an early guess, labelled,
  until 14 days and 2 checks. From 4 checks, each check from the third on
  is predicted from the days before it; if that misses by more than the
  plain average of earlier checks, the forecast stays quiet.
- **Never a diagnosis.** The words say how work and rest balance, and at
  risk they point to a doctor or counsellor.

## Consequences

Nothing leaves the phone. The forecast is honest about how little it knows
early on, and it improves with each check. Someone who never takes a check
gets strain read on the priors only, shown as an early guess.
