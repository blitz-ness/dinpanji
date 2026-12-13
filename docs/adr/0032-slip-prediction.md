# 32. Slip prediction and the one-tap check-in guess, learned on the phone

Date: 2026-12-13. Status: accepted.

## Context

The profile already notices patterns such as a habit that slips on one weekday, but only after the fact and one pattern at a time. A study of millions of gym visits and hand-washing events ("What can machine learning teach us about habit formation?", PNAS 2023) found that a simple logistic regression can predict a missed day well (AUC about 0.77), with days since the last time and the weekday as the strongest signals. The daily check-in also asks the same two questions every morning, which is friction when the answer could often be guessed.

## Decision

- **Slip prediction** (`src/core/predict/slip.ts`): a logistic regression with a little L2, trained afresh each day on the last twelve weeks of every daily or weekday habit (not break-a-habit ones). Features: days since the last time, missed yesterday, the 7- and 28-day rates, how often the tiny version is used, a short night against the person's sleep need, low energy yesterday, and the weekday.
- **It must earn the right to speak:** at least three weeks and 60 habit-days of history, and an AUC of at least 0.65 on the last two weeks, which it never trained on. Then Today shows one calm card for the habit most likely to slip (chance of at least 60%), with up to two reasons and a button for the tiny version.
- **The one-tap guess** (`src/core/predict/dayGuess.ts`): a small ridge regression per field predicts today's energy and mood from last night's sleep against the need, yesterday's check-in and how yesterday's habits went. After two weeks of check-ins, and only if it beat simply guessing the person's usual on the last week, the open check-in starts with "My guess for today" and one button to accept it. Changing it is the normal check-in, and every answer is new training data.
- **Everything stays on the phone.** No model, feature or prediction leaves the device; there is nothing new to sync or export. Predictions can be turned off in the profile.
- **Room on the web app.** Both load in a small on-demand chunk; the first load is 399 KB.

## Trade-offs

- A few hundred rows can still produce a lucky model; the held-out check makes that less likely but not impossible, and the wording stays tentative ("may be harder today").
- Training runs in plain TypeScript in a fraction of a second for a typical habit list, and at most once a day.
- Watch data (heart rate variability, sleep stages) and phone use will join as more features later; until then the guess rests on what the person logs.
- Selfie-based emotion detection was considered and rejected: facial expressions are a weak guide to how someone feels (Barrett et al., 2019), and face images are sensitive biometric data.
