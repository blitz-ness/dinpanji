# 46. Suggestions from the burnout forecast, and a pet that rests with you

Date: 2026-12-14. Status: accepted.

## Context

A forecast is only useful if it says what to do. The pet is the app's way
of showing how things are going, and it should never punish.

## Decision

- **Three suggestions at most** (`src/core/balance/suggest.ts`): one for the
  biggest reason strain went up (after-hours work: evenings off; back-to-
  back meetings: gaps between them; long stretches: short breaks; short
  sleep: sleep first), then ones that fit the state:
  - steady: a shutdown routine, one day fully off;
  - stretched: a break every 60 to 90 minutes (Albulescu et al. 2022),
    something in the evening that takes the mind off work;
  - strained: lighter habit targets, a meeting-free block, sleep first, time
    with people, gentle yoga;
  - at risk: a doctor or counsellor first, then a gentle season so habits
    rest without anything breaking.
  Each opens the part of Dinpanji that helps where there is one (Breathe,
  Stretch, People, Movement, the weekly review, gentle seasons). Nothing is
  changed for the person; they choose.
- **The pet rests with you.** On a day the forecast reads strained or at
  risk, a pet that would be waiting or napping is "resting" instead, with
  words that say a quiet day is what's wanted. A day with a check-in still
  makes it happy. The forecast writes the day to the `petRestsOn` value, so
  the Today screen reads one value and loads none of the model.

## Consequences

Break reminders from the computer companion are not part of this change; the
suggestion says to take the breaks without promising a reminder.
