# 38. Energy through the day

Date: 2026-12-13. Status: accepted.

## Context

People plan better when they know when their attention is likely to be high or low. Chronobiology research describes a common shape for a day: grogginess for an hour or so after waking (sleep inertia), a peak through the late morning, a dip in the early afternoon, a second lift in the late afternoon, and a slide toward sleep in the evening. Apps such as Rise show this as a daily energy schedule. Dinpanji already asks for wake and bed times in the profile, so it can draw the same shape without new questions.

The web first load sits close to its CI ceiling, so the card has to stay out of it.

## Decision

- `src/core/energy/schedule.ts` turns wake and bed times into six windows measured from waking: groggy (first 90 minutes), peak (to 6.5 hours), dip (to 9.5 hours), second lift (to 13 hours), steady, and wind-down (the last hour before bed). Days shorter than 8 hours are stretched to 8 so the windows stay sensible. These are population averages, not a measurement of the person, and the card says what each phase usually suits rather than giving orders.
- It is an optional area, `energy`, off by default, switched on in Settings > Areas and by the focus and sleep goals in the starter questions.
- The card reads only the wake and bed fields from the saved profile JSON (`dayFromProfile`), so the profile code stays out of its chunk. Without a profile it uses 06:30 to 23:00 and offers a button to set the real times.
- With a heavy sleep debt, a lazily loaded line from the daily check-in's sleep debt code says the peaks will be lower; loading it lazily keeps that code out of `__common`.

## Consequences

- The first web load grows by under 0.1 KB.
- The schedule does not yet learn from the person's own mood and energy check-ins; that could come later from the daily check-in data.
