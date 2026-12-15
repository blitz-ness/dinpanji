# 51. Every Health Connect record, read on a schedule; hours by day and emergency work

Date: 2026-12-15. Status: accepted.

## Context

Dinpanji read only steps, exercise, sleep, resting heart rate and HRV from
Health Connect, and only when the app came to the front. Google Fit's own
APIs take no new sign-ups and are supported only until the end of 2026;
Fit already shares its data into Health Connect, as do Samsung Health,
most watch apps and smart scales.

Working hours were one start and end for a set of weekdays. Many people
keep a shorter day (a half Thursday, a late Monday), and an emergency on a
day off was read as working late, or not counted when no hours were set.

## Decision

- Read Fit and every other app through Health Connect only. A new `vitals`
  table keeps one row per day for 120 days with 20 figures: totals for steps,
  distance, energy, floors, exercise, water and food energy; the day's
  average, lowest and highest heart rate and average blood pressure; and the
  day's last weight, body fat, blood oxygen, breathing rate, blood sugar
  (mmol/L), VO2 max and body temperature. Readings outside a real range are
  dropped (core/health/vitals).
- Cycle tracking, sexual activity and other reproductive records are never
  requested. They add nothing to habits or burnout and are the most private
  records Health Connect holds.
- One turn-on button asks for every record plus Health Connect's
  background-read and history permissions. A person can narrow it in Health
  Connect at any time.
- One pass (`health/sync`) reads habits' steps and exercise, the burnout
  model's signals and the vitals. It runs when the app opens or comes back,
  every 30 minutes while open, and as an `expo-background-task` about every
  hour while closed. In the background it writes into the open store if
  there is one; otherwise it loads the saved store, reads the phone, loads
  again and then writes, so anything saved meanwhile is kept.
- Working hours gain an optional `perDay` map of weekday to hours, saved
  with the hours.
- Emergency work on a day off is a row of its own in `extraWork`, keyed by
  day, kept 120 days, and joined into the hours in memory
  (`withExtraWork`). Its time counts as work in hours, not as after-hours
  work, and the week card counts the days off given up. The phone and the
  computer companion both join it in.

## Consequences

- Google Play asks for a health-permissions declaration for each record type
  and for background reads; the owner of the Play Console account fills it in.
- Background reads run when Android or iOS allows; on phones that limit
  background work, figures refresh when the app opens.
- iPhone keeps its current Apple Health reads; the vitals tiles show on
  Android only for now.
