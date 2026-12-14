# 47. Shared starting weights for the burnout forecast, from open data

Date: 2026-12-14. Status: accepted.

## Context

The burnout forecast (ADR 0045) starts from research weights and learns
each person's scale from their weekly checks. As with slips (ADR 0036), many
people's data could set better starting weights, but the app has no server.
No public dataset pairs work load with a burnout scale and daily signals:
TILES-2018 needs a data use agreement, GLOBEM sits behind credentialed
access, and the WRSD data isn't public. LifeSnaps (CC BY 4.0, 71 people,
about four months, Fitbit and daily mood answers) has the recovery side.

## Decision

- **Train only what the data can speak to.** `scripts/train-balance.py` runs
  the forecast's own carried z-scores for sleep, resting heart rate, HRV
  (RMSSD) and movement (steps) and fits them, pulled toward the research
  weights, to how tired people said they felt (TIRED and TENSE/ANXIOUS up,
  ALERT and RESTED/RELAXED down, standardised within each person). Mood and
  energy come from the same answers, so they and every work input keep
  their research weights.
- **Checked on people it never saw.** Five folds grouped by person compare
  the trained weights with the research weights (given their best single
  scale) and with no model. The weights ship only if they beat both;
  otherwise `src/core/balance/sharedWeights.ts` stays `null`.
- **Trained in the open**, in the same "Train the shared model" workflow as
  ADR 0036, which uploads the weights and a report. New weights reach the app
  through an ordinary pull request.
- **Safe to load.** `startingWeights()` lays shared weights over research
  only for known inputs with finite values no larger than 2.

## Trade-offs

Tiredness is not burnout, and LifeSnaps' participants are mostly young
European adults. The weekly check and each person's calibration on the phone
remain what ties the forecast to the person.

## First run (2026-12-14)

On LifeSnaps, recovery signals barely explained how tired people said they
felt the same day. Error on unseen people, as a share of no model: trained
weights 0.9995, research weights at their best scale 0.9990. The trained
weights (sleep −0.076, resting heart rate −0.092, HRV −0.013, steps −0.006)
didn't beat the research weights, so `sharedWeights.ts` stays `null` and the
app starts from the research weights. The weekly check and each person's own
calibration carry the forecast; a dataset with work load and a burnout scale
would be needed to do better.
