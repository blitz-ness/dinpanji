# 62. Today in the order of the day, and health in pictures

Date: 2026-12-17. Status: accepted. Builds on ADR 59.

## Context

The owner wanted Today grouped by time of day, a swipe to change the habit to
start, and a health page that shows its figures instead of writing them out.

## Decision

- **Order comes from the habit.** Each part of the day sorts by the first
  reminder, then by the saved order. (Dragging was left out here and added in
  [0079](0079-habits-in-your-own-order.md).)
- **The swipe turns the planet.** It follows the finger like a wheel and
  settles on an open habit (`settle` in `core/world`). Left is the next habit
  in the day, right the one before. Two arrow buttons do the same for anyone
  who can't swipe. Not now is gone, since turning away does its job.
- **A picked habit stays until it's done or the day ends,** then the next open
  one follows. The pick isn't saved or synced.
- **Health is drawn.** Rings, devices, bars, gauges and tiles carry the
  figures. The drawings are hidden from screen readers, which get the same
  figures as text. The arithmetic is in `core/health/board`.

## Consequences

- A habit without a reminder comes after the timed ones in its part of the day.
- Today's list includes the habit on the planet, so nothing moves as it turns.
