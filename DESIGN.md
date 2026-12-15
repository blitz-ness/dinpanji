# Design direction

Dinpanji should feel calm, warm and quick: as fast to use as a light switch, as kind as a friend.

## Principles

1. **Two-second check-in.** Marking a habit done takes one tap from the Today screen or a widget.
2. **Forgive, don't punish.** No streak resets, no red "failed" days, no guilt messages. Missed days slow progress; they never erase it.
3. **Celebrate small wins.** Every check-in gets a short, satisfying response (sound and haptics optional).
4. **The pet is a companion, not a hostage.** It never dies, gets sick or loses growth. It may rest when you're away and greets you when you return.
5. **Calm by default.** Few colours, generous space, no badges or counters competing for attention.

## Visual language

The look is called Pulse: a calm daily dashboard. Today opens with two rings, habits outside and Charge inside, with the pet in the middle over a sky that follows the hour. See ADR 52 (it replaces the garden look of ADR 49).

- **Palette:** cool mist background, lilac accent for buttons and the Charge ring, teal for done habits and the habits ring, amber for the Now marker and celebrations, coral for the heart. Low states read as rest in lilac, never red. Full light and dark themes in `src/ui/tokens.ts`, with contrast checked by `src/ui/tokens.test.ts`.
- **Type:** system fonts, so Bangla renders well everywhere. Display, title, heading, body and caption sizes, plus a large clock for the focus timer.
- **Shape:** round corners (10 to 28 points), soft shadows in light mode and thin borders in dark mode, where shadows don't show.
- **Controls:** buttons and check marks are keys with a darker edge under them that press down, so it's always clear what can be tapped. Inputs and switches have a 1.5 point outline that meets the 3:1 contrast rule.
- **Motion:** a short press and spring on every key, one pop per check-in and a sliding switch, all with React Native's own animation on the native thread, and none when the system asks for less motion. Nothing loops forever outside the pet.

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

Measured on 2026-12-14 with the three-place tab bar (ADR 50), the largest web first load (Today) is about 398 KB with tree shaking on (ADR 19). Each optional area loads its Today card and its screen as one chunk, so the parts they share stay out of the first load (ADR 37). React, React DOM, React Native Web and Expo Router alone are about 297 KB of that, so the 300 KB target can't be met without changing the web stack. CI warns above 300 KB and fails above 400 KB.
