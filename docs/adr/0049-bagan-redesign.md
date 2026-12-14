# 49. Bagan, the garden look

Date: 2026-12-14. Status: accepted.

## Context

The screens worked but looked plain: flat cards with thin borders, small
headings and buttons that read like text. Three directions were drawn as
concepts, and the garden one (Bagan) was picked.

## Decision

- The pet stands in a small garden on Today. Up to six plants grow in it,
  and they flower as the share of the day's habits done goes up. At night,
  in dark mode, the sky turns dark with a moon and stars.
- Primary and secondary buttons and the habit check are keys: a face on a
  darker edge that presses down 3 points and springs back. Cards use a soft
  shadow in light mode and a thin border in dark mode.
- The tab bar floats above the screen with rounded ends, and each tab page
  opens with a large title.
- Focus shows the ring on its own with the sleeping pet under the clock.
  Progress shows the week as seven stems that flower on full days.
- Motion uses React Native's Animated with the native driver, so no new
  animation library is added, and it stops when reduced motion is on.

## Consequences

- The garden is drawn in SVG and loaded on its own, so Today's first load
  stays under the 400 KB limit (about 399 KB now).
- Colours keep 4.5:1 for text and 3:1 for control outlines in both themes.
