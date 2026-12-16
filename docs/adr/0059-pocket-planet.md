# 59. The pet's world: a planet, scenes and celebrations

Date: 2026-12-16. Status: accepted. Changes the look of Today and Trends in
ADR 58 and its Moments. The three parts of Today, the tabs and the taps stay.

## Context

After ADR 58 the app was simpler, but the owner found it plain: still too much
text, controls that looked dated, and nothing to come back for. A quiet look in
the style of Apple's apps was tried on paper and turned down as monotonous. The
owner chose the pocket planet, with every page as a scene.

## Decision

- **Today is the pet's planet.** Each habit for the day has a spot on it. A
  habit starts as a sprout and is a tree once done, and the planet turns to
  bring the next habit beside the pet. Where things stand is worked out in
  `core/world`, so it is tested.
- **Trends opens on a galaxy.** Every day with something done in the last 30
  is a planet. Days without one are not shown as gaps.
- **Every inner page is a scene.** `Screen` takes a place, and `ui/world/places.ts`
  gives each place its sky. The pet stands there among things that belong to
  the page and says one short line. Settings stay plain.
- **One short line.** Longer explanations move behind an ⓘ that opens a sheet.
  An empty list leaves the page instead of describing itself.
- **Every completion fills the screen.** A habit, a task, a focus block, a
  breathing session and the day's check-in all call `celebrate()`. It closes by
  itself after about two seconds, or on a tap; a finished day and a new stage
  wait for a tap. The pet's move, its entrance, the shower, the colour and the
  words each go round their own list, so two in a row never share any of them.
- **Bangla speaks as a friend.** One voice, "তুমি", in everyday spoken Bangla,
  written for the moment and not translated word for word.

## Consequences

- With reduced motion on, scenes and celebrations show still.
- A new page needs a place, a line under `scene.*` and an ⓘ text, in both
  languages.
- Scenes load with the other pet screens through `ui/chunk.ts`. On its own,
  the scene put the sky's code into every page's first load.
- The offered habits' Bangla names changed. They are matched by name, so
  someone who added one earlier can be offered it again under its new name.
- The pet's traits are read from habit text, so a test checks that each offered
  habit gives the same trait in both languages.
