# 68. Quiet time in three ways, and free writing that stays here

Date: 2026-12-17. Status: accepted.

## Context

The app guided breathing and stretching but had nothing for boredom (Stolen
Focus, The Comfort Crisis), mindfulness (The Power of Now) or getting stress out
of the body (Burnout). Reflection was one short answer, not the long free
writing of The Artist's Way.

## Decision

- **One page, three sits:** do nothing, meditate, let stress out. They share one
  small timeline (`core/calm/sits.ts`) where each line takes a share of the time.
- **Words and a buzz, no voice.** Recorded voices would need a narrator in two
  languages and megabytes of sound, and phones rarely have a good Bangla voice.
- **Doing nothing shows no clock.** The screen stays on so the buzz at the end
  arrives (`expo-keep-awake`).
- **A sit is logged as `quiet`**, a new kind of movement row. It feeds the pet's
  calm side and is kept out of exercise and strain.
- **Free writing stays on the device.** Pages are in local storage, one a day, and
  never sync or export. They are the most private thing in the app, and a year of
  them would add megabytes to every sync. The page says so, and can be shared.

## Consequences

- Losing the phone loses the pages. Clearing a browser's data does too.
- Older versions of the app ignore `quiet` rows and keep them.
