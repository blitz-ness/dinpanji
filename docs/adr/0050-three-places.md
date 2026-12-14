# 50. Three places: Today, Garden and You

Date: 2026-12-14. Status: accepted.

## Context

The app had four tabs (Today, Focus, Progress and Settings) and 31 screens.
Most doors to the optional areas were text links: cards on Today that came
and went with the time of day, rows with two lines of text in Settings, and
"Open" buttons under the area switches. Some areas, such as the weekly
review, had no fixed door at all. Finding a tool meant reading.

## Decision

- The tab bar has three places: Today, Garden and You. Each tab is a drawn
  icon, and only the open tab shows its word beside it.
- Today keeps the pet, the garden and the habits. Two round keys at the top
  start the focus timer and add a habit. A row of round buds, one per area
  that is on, opens that area's card in place. Cards that only matter when
  something is due stay on Today.
- The Garden holds every tool in a fixed spot: the focus timer first, then a
  tile for each area that is on. Areas that are off show as seeds; tapping
  one says what it adds and asks before turning it on.
- You shows the companion, tiles for the profile, health, the weekly review
  and a gentle season, then progress. Settings opens from a key on You.
- Focus and Settings leave the tab bar and become pages with a back button,
  at the same addresses as before.
- Icons are drawn in SVG in code, one per area, tab and key, so no icon font
  or image files are added.

## Consequences

- Every area is at most two taps away and always in the same place, and the
  weekly review has a fixed door.
- The Garden, the top of You, the buds and the settings menu load as one
  chunk with import(), so the web first load stays under the 400 KB limit
  (about 398 KB on Today, a little lower than before).
- Settings > Areas keeps its switches but loses its Open buttons, since the
  Garden is now the way in.
