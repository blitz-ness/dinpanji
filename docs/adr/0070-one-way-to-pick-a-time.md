# 70. One way to pick a time

Date: 2026-12-17. Status: accepted.

## Context

Times were picked with a plus and minus button in steps of 5, 15 or 30 minutes,
or from a fixed list. Forty-two minutes of reading could not be logged, and a
time far from the first one took many taps.

## Decision

- **`TimePick` everywhere:** a few usual times to tap, and a last chip with a
  clock that opens a round dial of sixty minutes. Longer lengths and times of day
  add an hour row, and turning past the top moves to the next hour.
- **Times are kept to the minute.** The rounding to 5, 15 or 30 minutes is gone
  from tasks, phone time, screen-free time, sleep and sleep need. What the app
  works out itself (a free spot in the day, a learned sleep need) is still round.
- **Lengths start at one minute, not zero.** Nothing in the app can be logged or
  timed for zero minutes.
- **Plus and minus rows under the dial** do the same for a keyboard or a screen
  reader. The dial itself is hidden from screen readers.

## Consequences

- An older version of the app still rounds what it shows until it is updated.
