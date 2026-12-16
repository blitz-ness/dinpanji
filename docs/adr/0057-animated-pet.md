# 57. An animated pet, drawn in layers

Date: 2026-12-16. Status: accepted. Builds on ADR 5 (the pet is drawn in code).

## Context

The pet was one drawing that breathed and hopped, and for its first seven
active days it was a seed with no arms and hardly a face. The owner asked for
a lively character in the spirit of Duolingo's, and chose a leafy creature
drawn in code over a Rive rig, which needs an illustrator and a new native
library.

## Decision

- **Layers.** `PetArt` stacks one drawing per part (leaves, body, arms, eye
  whites, pupils, face) and moves each with React Native's `Animated`, using
  only transforms and opacity on the native thread. No library is added.
- **Acts.** It breathes, sways and blinks all the time, and every few seconds
  does something small that suits its mood. A check-in gets a cheer, the one
  that finishes the day a dance, a pat a giggle, and a focus session
  headphones. `core/pet/acts.ts` decides which, so it is tested. No act is sad
  or disappointed.
- **It hatches on the first check-in**, not the seventh active day. Every
  other threshold stays, so an existing pet can only move forward.
- **It stops** when its screen is not in front, and with reduced motion on it
  holds still poses.
- The logo is the same character, kept as SVG in `assets/brand/`; the app,
  web, Android and desktop icons are exported from those files.

## Consequences

- The drawing is simpler than an illustrator's. `PetArt` still takes only the
  pet's state, so a Rive rig can replace it.
- The journal's hatching entry moves to the first active day for everyone,
  since the journal is worked out each time.
