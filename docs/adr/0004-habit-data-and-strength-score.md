# 4. Habit data model and strength score

Date: 2026-12-12. Status: accepted.

## Context

Habits need to be logged on several devices at once, offline, and later merged by sync (ADR 2) without losing a check-in. Progress should also survive a missed day: a streak that falls to zero after one slip makes people quit.

## Decision

**Storage.** One TinyBase MergeableStore with three tables:

- `habits`: one row per habit. Schedules and reminder times are stored as small JSON strings, so a change to them merges as one field.
- `checkIns`: one row per habit, day and device (`habitId|day|device`). A device only ever writes its own rows, so two phones logging the same day add up instead of overwriting each other. The day's total is the sum of the rows.
- `rests`: one row per habit and day for planned rest days, which never count as a miss.

Days are stored as local `YYYY-MM-DD` keys, so a check-in belongs to the day the person lived, whatever the time zone later.

**Strength score.** Each planned day moves the score toward 1 when done and toward 0 when missed, with a half-life of 13 days: `score = score × 0.5^(1/13) + result × (1 − 0.5^(1/13))`. Rest days and unplanned days are skipped. Today only counts once it is done. Weekly, monthly and every-N-days habits are judged on the whole window, so the days they skip are not misses.

## Why

- Per-device rows make merging a simple sum, with no conflicts to resolve.
- An exponential score rewards consistency, recovers after a lapse and never resets, which matches the "never miss twice" idea in the product plan.

## Trade-offs

A deleted habit leaves its check-in rows behind on devices that have not synced yet; they are ignored because no habit refers to them, and a later clean-up pass can remove them.
