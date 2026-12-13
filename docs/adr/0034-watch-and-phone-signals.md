# 34. Watch and phone signals on the device

Date: 2026-12-13. Status: accepted.

## Context

The prediction model and the one-tap guess (ADR 0032) learn only from what the person logs. A watch already measures how the body is doing (resting heart rate, heart rate variability, sleep stages), and the phone knows how late it was used. Both are strong, effortless signals for energy and for slips, and the profile can learn from them too.

## Decision

- **A `signals` table, one row per day** (`src/core/signals/signals.ts`): resting heart rate, HRV (RMSSD), deep and REM minutes, screen time, unlocks, and minutes of screen time from 11 PM to 4 AM the night before. 0 (or -1 for late use) means not read; rows older than 60 days are dropped.
- **From Health Connect,** with the new read permissions for resting heart rate and HRV and the existing sleep one. Readings between 6 PM the evening before and 2 PM count for the day, so overnight values belong to the morning they lead into.
- **From Android's usage stats,** through a small local module (`modules/phone-use`) that reads only when the screen was on and when the phone was unlocked, never which apps were used. The person turns usage access on in the phone's settings; nothing is read before that.
- **Personal baselines:** HRV and resting heart rate are compared with their median over the last four weeks (at least seven readings). HRV under 85% of usual or resting heart rate 5 bpm over it counts as a strained day.
- **Where they're used:** the slip model gains "late night on the phone" and "strained" features; the one-tap guess gains HRV, resting heart rate and late use; the profile can notice lower energy after late nights or on low-HRV days; and once five of the last seven nights are measured, the health check-up's screens check uses them instead of a habit.
- **Turned on from the health screen,** in a Watch and phone section that only shows on phones that have Health Connect or usage stats.

## Trade-offs

- Signals sync with the rest of the data. Two Android devices would each write their own screen time for the same day, and the last one wins; phones are where most people's screen time is, so this is left for now.
- Signals are not in the JSON export, since they can be read again from the phone.
- iPhone has no screen time API for apps and is left out; heart data from Apple Health can follow.
- Usage access is a sensitive Android permission; Play may ask for a declaration if the app is ever published there.
