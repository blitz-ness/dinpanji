# 74. A price in hours, saving by itself, reading levels and quality

Date: 2026-12-17. Status: accepted.

## Context

Money, reading and people had the lowest score on the book scorecard (74%). Missing
were the cost of things in hours of life, automatic saving, levels of reading, and,
from Slow Productivity, caring about the quality of the work.

## Decision

- **Pay is kept on the device only** and is the one amount the app asks for. It is
  used to turn a price into hours and for nothing else. Prices aren't kept.
- **The app never touches money.** Automatic saving is four steps to follow at a
  bank and one line about what was set up (note kind `auto`). The monthly look back
  asks whether it went through.
- **A book has an optional `level`** (skim, read, study) with a few questions each.
  Nothing is asked when a book is added.
- **A focus session has an optional `craft`** from 1 to 3 beside its flow rating.
  Flow is how it felt; craft is how good the result was. The screen counts the proud
  ones against the 30 days before, without a score or a target.

## Consequences

- A new phone asks for the pay again.
- Older versions of the app ignore the new cells and keep them.
