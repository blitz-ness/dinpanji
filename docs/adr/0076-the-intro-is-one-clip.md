# 76. The intro is one clip

Date: 2026-12-17. Status: accepted. Replaces the six-scene intro of ADR 72; the
rest of that record still holds.

## Context

The first intro was a story with bars, a Next button and two lines of text per
scene. It read like slides. The user wants a short animated clip, the kind a
language app like Duolingo opens with.

## Decision

- **One shot of about sixteen seconds on the pet's own planet.** Rain wakes the
  seed, it runs past three habits that grow into trees and grows with them, the
  camera pulls back until the areas of life circle the planet, a phone closes
  around it, and it comes home with the question whether to look around.
- **One short line at a time, and only Skip to press** until the end.
- **Everything hangs on one clock.** `src/core/guide/clip.ts` holds the cues and
  turns each movement into points on that clock, which runs on the native thread.
- **Still drawn by the app, not a video.** It keeps the language, the pet's name
  and colour, and adds nothing to download. It uses the same planet and trees as
  Today, so the first page looks familiar.
- **With reduced motion or a screen reader on** the same scenes are shown as still
  pictures, one for each line, with a Next button.

## Consequences

- A change to the planet or the pet shows up in the clip by itself.
- The clip has no sound and can't be paused or wound back; it can be played again
  under Settings, Help.
