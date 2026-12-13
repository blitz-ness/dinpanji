# 22. Patterns from the check-in

Date: 2026-12-13. Status: accepted.

## Context

A check-in is only worth the ten seconds if it gives something back. Mood journals show which activities go with good days, but they usually work this out on their servers, and they often show any small difference as a finding. People then change their week around noise. Dinpanji keeps every entry on the device, so the patterns have to be worked out there too.

## Decision

- **On the device, every time.** The Stats screen shows a **How your days go** card when the check-in is on or any check-ins exist. It recomputes from the store when the screen opens; nothing is cached or sent anywhere.
- **Two weeks at a glance.** Bars for mood and energy over the last 14 days, with an empty bar for a day without a check-in, each readable by a screen reader.
- **A short list of factors.** Over the last 90 days: slept 7 hours or more, focused for an hour or more, finished the day's one thing, and each active build habit done on the days it was planned (rest days and days before it started are left out). Each is compared with mood and energy. Sleep is also compared with focus minutes the same day.
- **Only steady differences.** A pattern needs at least 14 logged days, 5 days on each side, a gap of at least half a point (or 15 focus minutes) and a Welch t value of 2 or more. At most five are shown, strongest first.
- **Worded as going together.** Each line says what tends to go with what, never what causes what, and a note under the list says so.

## Trade-offs

- Plain comparisons, not a regression. Factors that move together (a good night and a finished one thing) are each shown on their own. That is easier to read and to check by hand, and the note keeps the claim modest.
- No lag beyond sleep. Sleep belongs to the night before by design; other factors are same-day only.
- Habits to break are left out, since a "done" there is a slip and reads badly as a factor.
