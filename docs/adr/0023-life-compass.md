# 23. The life compass

Date: 2026-12-13. Status: accepted.

## Context

Habits answer "what do I do each day", not "what is it for". First Things First and The 7 Habits ask people to name their roles and check each week that none is left out. The ONE Thing narrows that to one aim for the year, then one for the quarter, down to the one thing for today, which Dinpanji already has. Goal apps that do this tend to grow into project managers with nested goals and progress percentages, which is more upkeep than most people keep up.

## Decision

- **Optional, off by default.** Turned on in Settings under Areas, with the synced value `compassOn`. When on, Today gets a **Compass** link and the quarter's open aim shows on the one thing card.
- **Six areas at most.** An `areas` table holds name, symbol and order. Adding a seventh is refused, and if two devices each add some while apart, only the first six in order are shown. Starting points (health, work, family, friends, learning, money, inner life) add an area with one tap.
- **One aim per year and per quarter.** An `aims` table is keyed by the period, `2026` or `2026-Q4`, with the text, the area it serves and when it was reached. There is no list of goals and no percentage; an aim is open or reached.
- **Habits link to areas without changing the habit.** A `habitAreas` table maps a habit's id to an area. Removing an area removes its links and leaves habits and aims in place. Each area shows how often its habits were done in the last seven days, and says plainly when an area had nothing.
- **It travels with the data.** Areas, aims and links are in the JSON export. Importing joins areas by name, keeps an aim already set for a period, and keeps a habit's existing link.

## Trade-offs

- No projects or nested goals. The plan's day planner and weekly review come next and can point at an area or aim, which keeps this part small.
- The area summary counts habits only. Focus time and the check-in are not split by area, because neither says which area it was for.
