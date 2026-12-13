# 37. A tab bar, a calmer Today, and one chunk per area

Date: 2026-12-13. Status: accepted.

## Context

Today had grown to more than a dozen cards. The habits, the reason most people open the app, sat below all of them, and Focus, Progress and Settings were small pills in the header. The pet, which grows with each check-in, was near the bottom, so its hop after a check-in was usually off screen.

The web first load was 400 KB of its 400 KB ceiling, so any new layout had to pay for itself. Metro puts every module that two chunks share into `__common`, which every page loads first. Each optional area's Today card and screen were separate chunks that shared parts such as `PlanRow` and `AttentionParts`, so those parts loaded for everyone, area on or off.

## Decision

- Today, Focus, Progress and Settings move into an Expo Router tab group, `src/app/(tabs)`. The bottom tab views already ship inside Expo Router's entry chunk, so the layout costs about 1 KB. Icons are drawn with the pet's SVG helpers, so no icon font loads.
- Today opens with `TodayHero`: the pet inside a ring that fills as the day's due habits get done, a greeting for the hour, the date and the count. With the pet hidden, the ring shows a percentage. The pet card is gone from Today; the pet screen keeps the detail.
- Order on Today: the hero, a gentle season, the empty-state set-up card, a running focus session, today's one thing, the habits, adding a habit, the slip hint and the weekly review, then the optional areas under More for today.
- Each of the seven areas with a shared part (plan, attention, body, reading, money, reflect, pause) gets an `area.ts` that exports its card and its screen. Today's lazy card and the route's lazy screen both import `area.ts`, so they are one chunk. Routes in `src/app/` become thin lazy wrappers; the screens live in `src/ui/<area>/`.

## Consequences

- The largest first load fell from 409 KB to 396 KB in bytes measured locally (about 405 KB before the area chunks, with the tabs added).
- Opening an area's screen on the web fetches its chunk first if Today has not already loaded it; the screen shows blank for that moment.
- Area core logic in `src/core/` is still in `__common`, because `src/store/actions.ts`, `hooks.ts` and `rows.ts` import it. Splitting the store by area is the next place to find room.
