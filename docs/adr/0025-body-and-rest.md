# 25. Body and rest

Date: 2026-12-13. Status: accepted.

## Context

The health books agree on a few things. Outlive and Spark ask for a weekly mix of endurance, strength and mobility rather than one kind of exercise. The WHO guidance is at least 150 minutes of moderate activity and strength work on two days a week. Breath and the research on slow breathing show that a few minutes of slower breaths, with a longer breath out, calm the body. Burnout and Rest treat recovery as part of training, and a sudden jump in load as the time rest matters most. Most fitness apps count calories, need an account or a subscription, and treat a day off as a broken streak.

## Decision

- **Optional, off by default.** Turned on in Settings under Areas, with the synced value `bodyOn`. When on, Today gets a **Body this week** card and there are two screens, Body and rest, and Breathe.
- **A weekly mix, by minutes and days.** A `moves` table holds each logged session with its day, kind (endurance, strength, mobility or breath), minutes and time. Endurance counts minutes over the last seven days; strength and mobility count days, because a strength day matters more than its length. Targets start at 150 minutes, 2 days and 2 days and are stored as synced values.
- **Health fills in endurance.** Fill in reads exercise minutes for the last week from Health Connect or Apple Health and writes one row per day with the id `health|day`, so reading again replaces the day instead of adding to it. On iPhone a 0 may mean no access, so it never clears a filled day.
- **Breathing that works offline.** Two patterns, slow (in 4, out 6) and box (4, 4, 4, 4), for 3 or 5 minutes. A circle grows and shrinks with each phase, a light tap marks each change, and with reduced motion on the circle stays still. A finished session, or one stopped after a minute, is logged as breath.
- **Food habits, not calories.** Five small food habits can be added to the habits in one tap. They are ordinary habits after that, inside the active habit limit.
- **Rest days keep streaks and the pet safe.** A planned rest day is stored in `restDays` and gives every active habit a rest day for that date, which already never counts as a miss. The pet's mood counts a rest day as a good day, but the pet only grows on days you did something.
- **A weekly strain check.** The card compares this week's movement minutes with the average week of the four weeks before. At one and a half times or more, with at least an hour a week usual, or when the check-in shows under six hours of sleep on average, it suggests a rest day.
- **The pet learns from the body.** Days with movement add to the mover trait and days with breathing to the calm trait, next to the habits.
- **Strings and cards load on demand,** like the other areas. The area switches in Settings moved into their own part with those strings.

## Trade-offs

- No heart rate, no calories, no step goals and no workout plans. Steps already fill in a count habit.
- Health is read only when you press Fill in, not on its own, to keep the permission tied to a clear action.
- The strain check uses minutes only, not how hard the work was, because the app does not ask for effort.
