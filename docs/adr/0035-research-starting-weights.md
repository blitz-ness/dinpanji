# 35. Predictions start from research, not from nothing

Date: 2026-12-13. Status: accepted.

## Context

The slip prediction (ADR 0032) needed three weeks of history before it could say anything, and both models started every weight at zero, so a few weeks of data could also teach them odd lessons. Pooling learning across users would help, but federated learning needs an aggregation server, and serverless (gossip) versions need every phone to find and stay connected to the others. The project's rule is no server.

## Decision

- **Research starting weights.** Each model has a table of starting weights whose direction and rough size come from published studies: days since the last time, yesterday's miss and recent consistency (Buyalskaya et al., PNAS 2023); short sleep and low energy (Barnes 2012); late-night phone use (Lanaj, Johnson and Barnes 2014); lower HRV and raised resting heart rate under strain (Kim et al. 2018); a slightly harder weekend and an easier Monday (the fresh start effect, Dai, Milkman and Riis 2014); sleep against need (Triantafillou et al. 2019); mood and energy carrying over from yesterday (Kuppens, Allen and Sheeber 2010); and progress on habits lifting mood (Amabile and Kramer 2011). They are set by hand from those findings, not fitted to the studies' data.
- **Training pulls toward research, not zero.** The slip model is now the most likely logistic regression given a Gaussian prior centred on the research weights (standard deviation 1 in log-odds), found exactly by Newton's method instead of a fixed number of gradient steps. The check-in guess is ridge regression toward its research weights. Where a person's history says little about a signal, its weight stays near research; where it says a lot, their history wins.
- **A cold start with a higher bar.** When a habit has about a week of history but not enough to check a learned model, the research model alone may point out a slip, only at a 70% chance or more (60% for a learned model), with a caption that says it is based on research for now. Once a learned model can be checked, it replaces the research model, and it still stays quiet if it ranks the held-out weeks poorly.
- **The check-in guess keeps its two-week gate,** since it needs real days to beat the person's usual; the research weights make its first guesses steadier.

## Alternatives

- **Weights trained offline on open datasets** (such as LifeSnaps, 71 people over four months, CC BY 4.0) and shipped in the app. Worth doing later for the watch signals; the datasets are small and not representative, so they would join the research table rather than replace it.
- **Federated learning, server-based or gossip.** Rejected for now: it needs a server or an always-on peer network, has no protection against poisoned updates in an open-source app, and model updates can leak data.
- **Opt-in weight donation** (a person exports only weights to the project, and releases ship the average). Possible later if many people use the app; it is manual and each file needs checking.

## Trade-offs

- Hand-set weights can be wrong for a given person; the higher cold-start bar, the caption and the held-out check limit the harm, and the "Not now" button and the profile switch still apply.
- Newton's method solves a 17 by 17 system up to 25 times a day, which takes a few milliseconds.
