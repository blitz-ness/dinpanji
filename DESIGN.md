# Design direction

Dinpanji should feel calm, warm and quick: as fast to use as a light switch, as kind as a friend.

## Principles

1. **Two-second check-in.** Marking a habit done takes one tap from the Today screen or a widget.
2. **Forgive, don't punish.** No streak resets, no red "failed" days, no guilt messages. Missed days slow progress; they never erase it.
3. **Celebrate small wins.** Every check-in gets a short, satisfying response (sound and haptics optional).
4. **The pet is a companion, not a hostage.** It never dies, gets sick or loses growth. It may rest when you're away and greets you when you return.
5. **Calm by default.** Few colours, generous space, no badges or counters competing for attention.

## Visual language

- **Palette:** warm paper background, deep green accent for progress, amber for celebration. Full light and dark themes in `src/ui/tokens.ts`, with Android dynamic colour later.
- **Type:** system fonts, so Bangla renders well everywhere. Four sizes only: title, heading, body, caption.
- **Shape:** soft corners (8, 14 and 22 points), thin borders rather than heavy shadows.
- **Motion:** one celebration per check-in, spring physics and haptics with Reanimated; the pet animates with Rive. Nothing loops forever outside the pet.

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

Measured on 2026-12-13 with the tab bar, the largest web first load (Today) is about 396 KB with tree shaking on (ADR 19). Each optional area loads its Today card and its screen as one chunk, so the parts they share stay out of the first load (ADR 37). React, React DOM, React Native Web and Expo Router alone are about 297 KB of that, so the 300 KB target can't be met without changing the web stack. CI warns above 300 KB and fails above 400 KB.
