# 36. A shared starting model from open data, trained in the open

Date: 2026-12-13. Status: accepted.

## Context

ADR 0035 gave the predictions starting weights from research. Many people's data would tune those weights better, but the app has no server, so it cannot pool its users' data or model updates. Public datasets offer another source of many people's data. LifeSnaps (Yfantidou et al., 2022, https://doi.org/10.5281/zenodo.6826682, CC BY 4.0) follows 71 people for about four months with a Fitbit, daily mood answers (SEMA) and surveys.

## Decision

- **Train offline, ship only numbers.** `scripts/train-shared.py` fits the same models as the app on LifeSnaps, starting from and pulled toward the research weights, and writes a few dozen numbers to `src/core/predict/sharedWeights.ts`. No LifeSnaps rows ship with the app.
- **Trained in the open.** The "Train the shared model" GitHub workflow downloads the dataset from Zenodo, trains, and uploads the weights and a report. It runs on demand and whenever the script changes, so anyone can rerun and check it. New weights reach the app through an ordinary pull request.
- **Checked on unseen people.** Five-fold cross-validation grouped by person compares the shared weights with the research weights alone. A part that doesn't beat research on people it never saw is left out, and the app keeps research for it.
- **Your model starts from the shared one.** Where shared weights exist, the app's training starts from them and pulls toward them instead of the research weights (`src/core/predict/shared.ts`), and the cold-start slip card says it's based on research and a public study. Bad or missing values are dropped when the app loads the weights, so a broken run can't break the app.
- **Proxies, stated plainly.** LifeSnaps has no habit logs, so a "habit" is reaching at least 80% of your usual step count. Energy comes from the alert, rested and tired answers, and mood from happy, rested, sad and tense. Sleep need is each person's median sleep. Late-night phone use and tiny versions aren't in the data, so those weights stay at research.

## Trade-offs

- 71 people, mostly in Europe and mostly young adults, may not match a given person. The per-person tuning on the phone (ADR 0032, ADR 0035) is what corrects this.
- Step goals are a rough stand-in for habits, so the slip weights from LifeSnaps may not beat research. The cross-validation check decides.
- The dataset's code of conduct forbids re-identifying participants. Only aggregate weights are kept, and the training report shows counts and scores only.

## First run (2026-12-13)

66 of the 71 people had enough days. On people the model never saw, the shared check-in guess missed by 0.59 points on the 1 to 5 scale for energy (research alone: 0.68) and 0.61 for mood (research alone: 0.70), so both ship. The slip weights ranked misses exactly as well as research (AUC 0.612 each), so the slip model keeps the research weights. The data says yesterday's mood and energy carry over most, and sleep against need and HRV matter less than the research weights assumed. Each person's own tuning on the phone still adjusts all of these.
