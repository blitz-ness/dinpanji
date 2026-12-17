# 77. The intro speaks

Date: 2026-12-17. Status: accepted.

## Context

The intro clip (ADR 76) was silent. The user wants music and a voice, made with a
free AI voice.

## Decision

- **One finished track for each language.** Music, effects and voice are mixed
  beforehand, so one player keeps everything in step with the clip.
- **The voice comes from open models run on our own computer**, whose licences
  allow use in an app. The app calls no voice service, and nothing is sent
  anywhere. The phone's built-in voice was left out: it differs by phone, and many
  have no Bangla.
- **The music and effects are our own**, written as code.
- **Polite by default.** It is quiet when the phone is on silent, plays beside
  whatever the person is listening to, and has a button to turn it off.
- **Browsers that want a tap first** show the button as off; a tap joins in at the
  right place.
- **No sound with reduced motion or a screen reader on:** there the pictures wait
  for the button, and the screen reader says the line itself.

## Consequences

- The voice says the written line, but not the pet's own name: it says "your
  companion" instead.
- Changing a line or a cue in `clip.ts` means mixing the tracks again. The recipe
  is in `assets/sounds/README.md`.
