# 63. The pet keeps moving, and moves the way you feel

Date: 2026-12-17. Status: accepted. Builds on ADR 57.

## Context

The pet breathed, and did something small every 7 to 14 seconds. On most pages
its mood was fixed, so it read as a picture. The owner asked for a livelier pet
on every screen that also reflects how the person is.

## Decision

- **Never quite still.** It shifts its weight, its arms swing and it acts about
  every three to seven seconds. It greets you on each page you open. Asleep it
  stirs, and in a focus session it only nods.
- **It belongs where it stands.** Each page has its own acts: it jogs on Body,
  reads on Reading, breathes slowly on Breathe.
- **It moves the way you feel.** `petCondition` gives lively, steady, tired or
  tender from the Energy score and the moods you logged. Lively is quick and
  bouncy. Tired is slow, heavy-eyed and yawning. Tender stays close and hugs.
  Tired or tender, it does nothing wild.
- **Company, not a mirror of sadness.** It is never sad, and with nothing
  logged it is steady, since no data says nothing about you. The Pet page says
  in one line why it moves as it does.
- `LivePet` adds the condition, so every place that draws the pet gets it.

## Consequences

- All motion is still transforms and opacity on the native thread, stops when
  its screen is not in front and is off with reduced motion.
- A new page needs its acts in `Scene`.
