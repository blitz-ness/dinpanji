# 41. Focus support for ADHD

Date: 2026-12-13. Status: accepted.

## Context

Habit apps tend to show everything at once: every habit, every card. For many people with ADHD that wall of choices is where the day stalls. What usually helps is well described in ADHD coaching and research on executive function: one visible next step instead of a list, time made visible (time blindness is common), a very small way to start (the hardest part is starting), and an immediate reward the person picked, since delayed rewards motivate less. These help anyone who finds starting hard, so the feature is named for what it does, focus support, and the settings page says who it was built around.

The web first load sits close to its CI ceiling.

## Decision

- `src/core/adhd/now.ts` holds the pure parts: `nextUp` picks one open habit, ordering by the part of the day you're in, then earlier parts you haven't got to, then anytime habits, then later ones; `putOff` sends a habit to the back of the line so "Not now" cycles; a reward menu (up to 8 short items, stored as JSON in the synced value `adhdRewards`) with `rewardFor` giving a steady reward per habit and day; and `dayLeft`, the waking time left before bed, which handles a bedtime after midnight.
- A synced switch, `adhdOn`, set on its own Settings page rather than among the areas, because it changes how Today behaves rather than adding a card.
- With it on, Today shows a "Right now" card with the habit, a Just 5 minutes button that starts the focus timer, the reward, and a bar of the day left. The full habit list and the More for today cards are hidden behind a tap each.
- The Focus tab gets a Just 5 minutes button for everyone.
- The card and the settings page share one lazy chunk (`src/ui/adhd/area.ts`) and the area strings. Wake and bed parsing moved to `src/core/energy/day.ts` so the card doesn't pull in the energy schedule.
- The settings page says plainly that this is not a diagnosis or treatment.

## Consequences

- The first web load grows by under 1 KB, mostly the Settings row, the Today toggles and their strings.
- "Not now" is kept only for the visit to Today; it resets when the day changes or the app restarts, so nothing is put off for good by accident.
- Medication reminders, body doubling and task breakdown were left out for now; task breakdown already exists as a habit's steps.
