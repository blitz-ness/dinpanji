# 39. Reminders that learn

Date: 2026-12-13. Status: accepted.

## Context

A reminder works when it arrives at a moment the person can act and says something that moves them. The time a person picks when making a habit is a guess, and which wording works differs from person to person and from day to day. Reinforcement learning research on mobile health (for example HeartSteps and its successors) uses contextual bandits for exactly this: choose a nudge, see whether the behaviour followed, and shift towards what works, while still trying the alternatives now and then. Dinpanji has no server, so the learning has to happen on the phone.

## Decision

- `src/core/reminders/learn.ts` is a pure contextual bandit per habit with two independent arms: a time shift of -30, -15, 0, +15 or +30 minutes from the set time, and a wording (cue, tiny version, identity, reason, just start, and "don't miss twice"). Wordings appear only when the habit has the part they quote.
- The context is whether the habit was kept on its last reminded day. "Don't miss twice" is offered only after a miss.
- Choices use Thompson sampling over Beta posteriors. The set time and the cue wording start one success ahead, so the first days stay close to what the person chose. Other habits' results for the same arm and context form a weak prior (a quarter weight, capped), so a new habit starts from what has worked for this person.
- Reward: 1 when the habit is done within three hours after the reminder fires, 0 when it isn't done or only later. Days already done before the reminder, rest days and gentle seasons teach nothing. Results are counted once a day, for days up to yesterday.
- Phones keep repeating notifications, so a choice stays scheduled until the app next opens and chooses again; the record of choices says which was in force on each day.
- State lives in the phone's local key-value store, not the synced store, because it describes this phone's notifications. A synced switch, `learnRemindersOff`, turns it off. Settings > Habits shows what has been learned after a week of results and can clear it.
- The scheduler and the settings list share one lazy chunk (`src/reminders/chunk.ts`), so none of this is in the web first load; the web app has no reminders.

## Consequences

- The first web load grows by about 0.3 KB, all of it strings.
- When the app isn't opened for several days, the last choice keeps repeating; learning resumes on the next open.
- The learner sees only check-ins, not whether the notification was seen, so a habit done for other reasons after the reminder still counts as a success.
