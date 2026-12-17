# Design direction

Dinpanji should feel calm, warm and quick: as fast to use as a light switch, as kind as a friend.

## Principles

1. **Two-second check-in.** Marking a habit done takes one tap from the Today screen or a widget.
2. **Forgive, don't punish.** No streak resets, no red "failed" days, no guilt messages. Missed days slow progress; they never erase it.
3. **Celebrate small wins.** Every check-in gets a short, satisfying response (sound and haptics optional).
4. **The pet is a companion, not a hostage.** It never dies, gets sick or loses growth. It may rest when you're away and greets you when you return.
5. **Calm by default.** Few colours, generous space, no badges or counters competing for attention.

## Visual language

The app is the pet's world, and the world is the bold thing on every screen; the controls around it stay quiet. Today is a small planet under a sky that follows the hour, where each habit is a sprout that becomes a tree when it's done, with the day listed below from morning to evening. Swiping the planet left or right turns it like a wheel to another habit, and two arrows do the same. Trends opens on a galaxy with a planet for each day something got done. See ADR 59, which builds on ADR 58.

- **Every page is a scene.** The pet stands among things that belong to the page and says one short line. Settings stay plain.
- **One short line.** Anything longer waits behind an ⓘ. An empty list leaves the page instead of describing itself.

- **One clear action.** Each screen has one filled button. Other actions are soft lilac or plain text.
- **One thing at a time.** Hints take turns on one card instead of stacking, and what rarely needs a look folds away.
- **Show figures as pictures.** A health figure is a ring, bar, gauge or drawn object first, with the number on it and the advice behind an ⓘ or one tap away.
- **Celebrate, never scold.** Everything finished fills the screen for about two seconds, with the pet doing a different trick each time. A finished day and a new stage wait for a tap. No lost streaks, hearts or leagues.

- **Palette:** cool mist background, lilac accent for buttons and the energy score (called `charge` in the code), teal for done habits and the day's progress, amber for the Now marker and celebrations, coral for the heart. Low states read as rest in lilac, never red. Full light and dark themes in `src/ui/tokens.ts`, with contrast checked by `src/ui/tokens.test.ts`.
- **Type:** system fonts, so Bangla renders well everywhere. Display, title, section, heading, body and caption sizes, plus a large clock for the focus timer.
- **Shape:** round corners (10 to 28 points), soft shadows in light mode and thin borders in dark mode, where shadows don't show.
- **Controls:** buttons and check marks are keys with a darker edge under them that press down, so it's always clear what can be tapped. Two or three short choices share one track; longer ones wrap as chips. Field labels are bold and sit above the control. Inputs and switches have a 1.5 point outline that meets the 3:1 contrast rule.
- **Icons:** habits, moods and areas use the app's own drawings (`src/ui/icons`), in the pet's flat, rounded style. An emoji without a drawing shows as it is.
- **Width:** pages and the tab bar stop at 640 points on wide windows.
- **Motion:** a short press and spring on every key, one pop per check-in, a shower that falls once in a celebration, and a sliding switch, all with React Native's own animation on the native thread, and none when the system asks for less motion. Nothing loops forever outside the pet.

## Words

- Plain, short and kind, from the person's side. Say what to do, not how the app works.
- **Bangla** is written as a friend talks: "তুমি", everyday spoken words, never a word-for-word translation. Use করো, একটা and আর, not করুন, একটি and এবং. A common English word people really say (রিমাইন্ডার, সিঙ্ক) beats a formal Bangla one.
- Don't glue a Bangla ending onto a name that gets filled in (`{{name}}`); it breaks with some names.

## Accessibility

- WCAG 2.2 AA contrast in both themes, and touch targets of at least 44 points.
- Every control labelled for TalkBack and VoiceOver, in both languages. The pet has a text description of its mood and stage.
- With the system's reduce-motion setting on, the pet shows still poses.
- Heatmap colours are safe for colour-blind users, with numbers available on tap.
- Text scales with the system font size without clipping.
- Bangla and English are tested with long strings on every screen.

## Performance budgets

"Production grade" means measured budgets, checked so that a slow change fails instead of shipping.

| Measure | Target | Checked by |
| --- | --- | --- |
| Cold start to usable Today screen, mid-range Android | Under 1.5 s | Release build timing on a test device |
| Check-in to visible and haptic feedback | Under 100 ms | Maestro flow with timing |
| Scrolling and pet animation | Steady 60 fps, 120 fps on capable screens | Performance monitor in release builds |
| Web first load (compressed JavaScript) | Under 300 KB before the pet loads | Bundle size check in CI |
| Pet file | Under 200 KB for all stages | File size check in CI |
| Sync of a typical day's changes | Under 2 s on 4G | Integration test against a fake Drive |
| Five years of daily data for 20 habits | Opens and charts without lag | Seeded performance test (`src/core/performance.test.ts`) |

Measured in CI on 2026-12-16 with the persona card and book search (ADR 60 and 61), the largest web first load is 402 KB with tree shaking on (ADR 19). Features still load on demand, so a jump usually means an area's code leaked into the shared chunk: fix that before raising the ceiling. Each optional area loads as one chunk, and so do the pet and the screens around it (`src/ui/chunk.ts`), so the parts they share stay out of the first load (ADR 37). React, React DOM, React Native Web and Expo Router alone are about 297 KB of that, so the 300 KB target can't be met without changing the web stack. CI warns above 300 KB and fails above 420 KB (400 KB until 2026-12-16).
