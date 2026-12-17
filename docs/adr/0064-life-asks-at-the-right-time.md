# 64. Life asks at the right time, and learns when that is

Date: 2026-12-17. Status: accepted. Builds on the learned habit reminders.

## Context

Nothing reminded anyone to log in the Life areas, so they were forgotten. The
owner asked for the app to ask when it fits and to keep learning from use.
Setting a time for each of ten areas would be work, and wrong most days.

## Decision

- **No times to set.** Each area starts from a fitting moment between getting
  up and going to bed, then moves to when the person logs it. Working days and
  days off are learned apart, and old days fade with a half-life of 21 days.
- **Ignoring is an answer too.** An unanswered question makes that time less
  likely and the area quieter, up to two weeks apart. Logging wakes it again.
- **Few, and only when there is something to log.** At most three a day and 90
  minutes apart; none for what is already logged, in a gentle season, or on a
  planned rest day for exercise. One that would fall in a work meeting or focus
  session waits until it is over.
- **On Today and as a notification.** The card on Today asks while it fits, and
  the area has a ring in Life. Phones also get a notification, on a channel of
  its own, and tapping it opens the page. Questions are planned a week ahead.
- **It stays on the device.** Times and answers are kept locally and never
  synced. Only the switch that turns the questions off is.
- **Plain counting, not a model.** The score of a time is a sum of nearby logs
  minus nearby ignored questions, so it works from the first day and can be
  tested (`core/reminders/life.ts`).

## Consequences

- The plan is made when the app is open. Something logged on another device is
  known here only after the next sync, so a phone may still ask about it.
- What sync or a watch fills in counts as done but teaches no time.
- Android may deliver a question up to an hour late to save battery.
- A new Life area needs a topic in `lifeTopics.ts`, a starting moment and its
  texts under `asks`.
