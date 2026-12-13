# 30. Starter packs, a learning profile and sleep debt

Date: 2026-12-13. Status: accepted.

## Context

Setting up a habit app takes many taps before it gives anything back, and most people stop there. Pre-filled habits help, but only when they suit the person. Sleep is the habit most others rest on, and a single night's hours say little; what matters is the sleep owed over the last couple of weeks. Rise popularised this as sleep debt, counted over 14 nights with recent nights weighing more, against a need that differs between people.

## Decision

- **A profile of a few answers,** asked in six short steps on first open or from Settings: when the day starts and ends, the best hours, what a day is mostly made of, up to three goals, a pace and a sleep need. It is one synced value holding JSON, normalised on every read.
- **Starter packs** (`src/core/habits/packs.ts`): nine sets of habits with reminders tied to points in the person's day (waking, best hours, midday, end of work, bed). The profile ranks them and suggests two; adding one skips habits that already exist, turns on the areas it needs and raises the habit limit to fit.
- **The profile learns** (`src/core/persona/learn.ts`), once a day and only on the device: the real start and end of the day from check-ins, the hours focus and flow are best, weekdays a habit tends to slip, how often tiny versions are used, the weekly energy rhythm, sleep before good days and rebound nights. Each finding has an id; marking one as not right keeps it out of the profile.
- **Reminders follow the habit.** A habit with one reminder moves to ten minutes before its usual time when that differs by more than half an hour, at most once a week. The last ten moves are kept in the profile; undoing one puts the old time back and pins the habit.
- **Sleep debt** (`src/core/daylog/sleepDebt.ts`): 14 nights, each weighted 0.87 times the one after it and normalised, compared with the need. The need starts from age (8 to 10 hours at 14 to 17, 7 to 9 from 18, 7 to 8 from 65) or 8 hours, and is refined from the nights before good-energy days and from rebound nights. Under 5 hours of debt counts as a good range.
- **Room on the web app.** The profile screen, the daily learning and the reminder moves load as one chunk on demand; the sleep debt line loads on its own. The first load stays under the 400 KB ceiling.

## Trade-offs

- Learning needs weeks of logs before it says anything, so a new profile shows little under What I've noticed.
- Moving reminders on its own could surprise someone; it can be switched off, each move is listed, and an undone move is never repeated.
- Sleep need is a guide from the person's own answers and logs, not medical advice, and the app asks for no health conditions.
- The profile is not yet part of the JSON export; it travels between devices through sync.
