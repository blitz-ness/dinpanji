# 79. Habits in your own order

Date: 2026-12-17. Status: accepted. Changes part of ADR 62.

## Context

ADR 62 ordered Today by reminder time and left dragging out. The owner had asked to
reorder habits, and still wants to.

## Decision

- **Reminders decide until you do.** The first move saves the order that is on
  screen and turns on `habitsByHand`. From then on the saved order decides, and
  reminder times no longer do. One button goes back.
- **One list for the whole day.** All four parts of the day show, also empty ones.
  Dragging a habit past a heading changes its part of the day, not its reminders.
- **A page of its own,** opened by a long press on a habit or a key beside the first
  heading. Today also scrolls, and its planet turns with a swipe, so dragging there
  would fight with both.
- **Dragging is never the only way.** A tap on a habit shows up and down keys.
- **It syncs** as ordinary cells on the habit. If two devices reorder before they
  sync, both end up with the same order, which may mix the two.

## Consequences

- A new habit goes last in its part of the day once the order is your own.
- The planet, the widget and focus support follow the same order.
- The page doesn't scroll by itself while you drag, so a very long list takes two
  drags or the keys.
- The export file keeps the order of the habits, but not that it was set by hand.
