# 67. Highlights come back as questions, and a line about enough

Date: 2026-12-17. Status: accepted.

## Context

Kept highlights were only a list to scroll. Make It Stick and Building a Second
Brain both say a note is worth keeping when it returns at the right time, and
that recalling it beats reading it again. Money had monthly look backs but no
place for what is enough (The Psychology of Money).

## Decision

- **Fixed steps, not a memory model.** A highlight comes back 2, 7, 21, 60 and
  then every 150 days after the last answer. Forgetting starts it again at 2.
  Grades and per-line ease, as in flashcard apps, would ask too much of a habit
  tracker.
- **The question comes first.** The card shows the book and, for longer lines,
  the first words. The line itself waits behind a button.
- **At most three a day**, the longest waiting first and books mixed. There is no
  count of what is waiting and no notification, so missing a week costs nothing.
- **Two cells on the highlight** (`seenOn`, `step`) hold it all, so it syncs,
  exports and imports with the line. Lines kept before this start at once.
- **Enough is a note of one line**, of a new kind with a fixed id. It is shown
  above each month's look back.

## Consequences

- Two devices answering the same question on one day merge cell by cell, which at
  worst brings a line back a little early or late.
- Older versions of the app ignore both and keep the cells.
