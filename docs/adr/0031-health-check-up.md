# 31. A health check-up from what you already log

Date: 2026-12-13. Status: accepted.

## Context

People change their routine, food and exercise when they can see the gap between what they do and what is good for them. Dinpanji already holds most of the evidence: movement and strength days in Body and rest, sleep in the daily check-in, food, water, daylight and phone habits, and phone intentions in Attention. What it lacked was one place that set these against the guidelines and offered a way to close each gap.

## Decision

- **A check-up, not a score** (`src/core/wellbeing/checkup.ts`). Seven checks for the last seven days: movement against WHO's 150 minutes a week (420 under 18), strength against two days (three under 18), sleep debt against the person's need, fruit and vegetables and water on five days of seven (WHO's 400 g a day; EFSA's 2 to 2.5 litres), and morning daylight and a calm evening phone on four days. Each is good, a gap, or can't be told yet.
- **Habits are recognised by their emoji,** since packs, the food habits in Body and rest and people's own habits use the same ones (🥦 🍎 💧 ☀️ 📵 🚶 and so on). Minutes habits with a movement emoji count toward movement.
- **Every gap points to a fix:** a starter pack, or the area to turn on. A new Eat well pack adds vegetables, fruit, water, no sugary drinks and no extra salt at dinner.
- **About you is optional:** year of birth sets the guidelines for under-18s and over-65s; height and weight give a BMI for adults, shown with the usual range and the lower South Asian threshold of 23 from the WHO expert consultation. There are no calorie targets and no weight goals.
- **Room on the web app.** The health screen loads in the same on-demand chunk as the profile, so the first load doesn't grow.

## Trade-offs

- Emoji matching can miss a habit with an unusual emoji or count one that isn't meant; the check-up then says it can't tell, or the person can change the emoji.
- Guidelines are for populations; the screen says plainly that it is a guide, not medical advice.
- BMI ignores muscle and build. It is shown only when asked for, and never as a goal.
