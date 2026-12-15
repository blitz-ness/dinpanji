# 52. Pulse: a Charge score and two rings on Today

Date: 2026-12-15. Status: accepted. Replaces the look in ADR 49 (Bagan).

## Context

The owner found the garden look plain and asked for a full overhaul. Three
directions were mocked up after a study of 23 apps in nine categories; the
owner picked Pulse: a calm daily dashboard in a cool lilac and teal palette,
with two rings at the top of Today (borrowed from Apple Fitness), a
readiness score built from contributors (Oura, WHOOP), and a sky that follows
the hour (Apple Weather).

## Decision

- **Charge** (core/charge) is a score from 0 to 100 for how ready the body
  looks today: last night's sleep against the person's need (weight 0.45),
  HRV and resting heart rate against their 7-day baselines (0.35) and
  yesterday's steps (0.2). The energy the person logged counts (0.3) only
  when no heart data was read. The score is the weighted mean of the parts
  that were read; with none, or with steps alone, there is no Charge and
  Today shows the habits ring alone. 70 and up reads as Charged, under 40 as
  a rest day, never as a warning or in red.
- **Today** opens with the date and the Charge's word, then a sky card with
  two rings: habits outside in teal, Charge inside in lilac, the pet in the
  middle (or the day's share as a number when the pet is hidden). The sky is
  dawn, day, dusk or night by the hour, and soft lilac on a rest day. Under it,
  tiles for last night's sleep, resting heart rate and today's steps show
  when they were read, and open the health page.
- **Habit rows** get round 52 point check keys that turn teal when done,
  and the first habit still to do gets an amber outline and a Now marker.
- **Palette:** cool mist background, lilac accent (buttons, links, Charge),
  teal for done, amber for Now and celebrations, coral for the heart. A new
  test checks every text pair at 4.5:1 and every control and mark at 3:1 in
  both themes.
- The hero loads with import(), so the pet art and the health stores stay
  out of the web first load; the garden backdrop is gone.

## Consequences

- Next, in their own changes: tabs become Today, Trends, Life and Me; an
  evening For now card and wind-down layout; sound scenes on the focus timer;
  and a first-run "what counts today" choice.
- Charge reads only what is already stored on the phone; nothing new is
  collected for it.
