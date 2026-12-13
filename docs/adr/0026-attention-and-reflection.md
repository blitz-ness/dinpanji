# 26. Attention and reflection

Date: 2026-12-13. Status: accepted.

## Context

Digital Minimalism, Indistractable and Stolen Focus agree that phone time drops when you decide ahead how much you want, protect a stretch of time with no phone at all, and notice what you were trying to get away from when something pulled you off track. Screen-time apps mostly block and nag, need a system permission to read usage, and still leave you without a plan. Four Thousand Weeks, Meditations and the journaling research ask for a short look back each evening, an honest list of what you will leave undone, and a sense of how few weeks a life holds. Journaling apps ask for long entries, and long entries stop after a week.

## Decision

- **Two optional areas, off by default,** each turned on in Settings under Areas with the synced values `attentionOn` and `reflectOn`.
- **A daily phone intention you mark yourself.** The `attention` table holds one row per day: the minutes you mean to spend on your phone for anything that isn't a task, whether you kept to it (asked from 6 in the evening), and an offline block with a start time and length. The app does not read screen time; it never asks for usage access.
- **An offline block on Today.** While the block runs, the card shows how long is left. It is an agreement with yourself, not a lock.
- **Pull notes.** A `distractions` table holds what pulled you away and what set it off (bored, stressed, tired, lonely, stuck or something else), with the counts for the last 30 days, so the trigger you meet most is the one to plan for.
- **One evening question.** Fourteen questions take turns by date, so a given day always has the same one on every device. The answer is stored with the number of its question in `reflections`, one row per day, and shows on Today from 6 in the evening.
- **Choosing what to leave undone.** An `undone` list holds what you decide not to do, as a list to read rather than a guilty backlog.
- **Life in weeks.** With a year of birth, stored as `birthYear` and never sent anywhere else, the screen shows weeks lived and weeks left of 80 years, and a grid of 80 years.
- **The pet learns.** Days you kept to your phone intention add to the calm trait, and days with an evening answer add to the learner trait.

## Trade-offs

- With no reading of real screen time, the phone intention relies on you to be honest. The gain is no system permission and nothing to tamper with.
- The life-in-weeks picture is a reminder, not a forecast. Eighty years is a round number, and the year of birth can be forgotten with one button.
