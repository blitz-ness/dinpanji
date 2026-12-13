# 40. Calm and focus: breathing patterns and stretch routines

Date: 2026-12-13. Status: accepted.

## Context

People asked for ways to calm the mind and get ready to focus inside the app. Breathing already existed inside Body and rest, with two patterns, so only people who turned that area on could find it. Slow breathing with a long breath out is the best-studied quick way to settle: in a month-long randomised study, five minutes a day of cyclic sighing (two breaths in, one long breath out) improved mood and lowered breathing rate more than mindfulness meditation (Balban et al., Cell Reports Medicine, 2023). Gentle yoga and stretching help with tension and are easy to fit between tasks.

## Decision

- Breathing gains three patterns: cyclic sighing (in 2, top-up 1, out 6), even breathing at about 5.5 breaths a minute (the pace used in heart-rate-variability training), and 4-7-8 for winding down. Sighing is the default. Lengths are 1, 3 or 5 minutes, and each pattern says what it suits. `/breathe?pattern=sigh&minutes=1` starts at once.
- `src/core/calm/routines.ts` holds five routines of 3 to 7 minutes built from 19 gentle poses, each held for a set time, with both sides spelled out. The stretch screen follows them with a ring per hold, pause, skip and stop; a minute or more is logged as mobility, so it counts in Body and rest's weekly mix.
- A new optional area, `calm`, puts a card on Today with the one-minute reset and links to breathing and the routines. The calm and focus goals in the starter questions turn it on. Body and rest's card also links to the routines.
- Poses are text, not pictures, to stay light and offline. Every pose avoids load on the knee and neck, and the screen says to move gently and skip what doesn't suit the body. The app makes no medical claims.

## Consequences

- The card and screen are one lazy chunk; the first web load grows only by strings.
- Pose descriptions without pictures may be hard to follow for someone new to yoga. Simple line drawings could come later.
