# 53. Four tabs: Today, Trends, Life and Me

Date: 2026-12-15. Status: accepted. Builds on ADR 50 (three places) and ADR 52 (Pulse).

## Context

Pulse gives Today a daily glance. The numbers behind it (how the habits went
over a week, month or year, how the Charge moved, and how the body compares
with its usual) had no home: the You tab mixed the companion with progress
charts, and the Garden name no longer fits the Pulse look.

## Decision

- The bar has four tabs, each an icon with its word under it, the open one
  on a soft pill: **Today** (rings), **Trends** (bars), **Life** (a grid of
  every area) and **Me** (the companion, profile, health, review, season and
  Settings). Routes keep their file names, so links still work.
- **Trends** (core/trends) shows Week, Month or Year: the habits rate and its
  change in points from the range before (borrowed from Revolut), a bar per
  day or per four weeks, the Charge as a dot under each bar with a crown at
  85 or more (Oura), and sleep, steps, resting heart rate and weight this
  week against their 90-day average with an arrow (Apple Fitness). Arrows are
  lilac or grey, never red or green, so nothing reads as a verdict. Patterns,
  habit strength and archived habits follow.
- **Life** opens with three big start keys, Focus 25, Breathe 1 minute and
  Stretch, then the area tiles and the areas still off.
- Trends loads with import() and its strings with the area strings, so the
  web first load stays under the 400 KB ceiling.

## Consequences

- The evening For now card, focus sound scenes and the first-run choice
  follow in their own change.
