# 54. For now, tiny-first rest days, focus sounds and what counts

Date: 2026-12-15. Status: accepted. Builds on ADR 52 (Pulse) and ADR 53 (four tabs).

## Context

Pulse reads the day (habits and Charge) but did not yet act on it. The
research behind the redesign pointed at three habits of the best apps: one
suggestion that fits the moment (Headspace, Oura), a kinder day when the body
is tired (Bearable, Finch), and sound while focusing (Calm, Forest). People
also track different things: some wear no watch, some don't care for steps.

## Decision

- **What counts today?** A card on Today, shown once until saved, with five
  chips: Sleep, Steps, Heart, Calm and Focus, all on at first. The choice is
  kept as a JSON list (core/charge `parseCounts`). Sleep, Heart and Steps
  leave out their tile and their part of the Charge (`chargeSkip`); Calm and
  Focus decide which For now suggestions appear. Me has a quiet key that shows
  the card again.
- **For now** (core/charge/forNow): at most one card under the hero. From 9 at
  night, a minute of slow breathing; on a low Charge, a rest day where tiny
  versions count fully; on a charged morning, one 25-minute focus block.
  "Not now" closes it until tomorrow.
- **Tiny first:** on a low Charge every habit with a tiny version shows it as
  a soft amber key under its name, so the smallest step is the first one seen.
- **Evening hero:** from 9 at night the hero folds into one small row (rings,
  pet, done out of due, Wind down), so what is left sits higher on the screen.
- **Focus sounds and blocks:** a running focus block offers Rain, Forest,
  Waves or Off (expo-audio, 30-second loops bundled with the app, mixed with
  other audio and silent in silent mode), and four dots fill with the blocks
  done today, one round of four at a time.

## Consequences

- The cards, the sound code and their strings load with import(), so the web
  first load stays under its budget.
- The sounds add about 560 KB to the app download.
- Low Charge never reads as a warning: the words are "rest day" and the
  suggestion is to do less.
