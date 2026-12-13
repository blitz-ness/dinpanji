# 21. The daily check-in

Date: 2026-12-13. Status: accepted.

## Context

Habits are one part of a good day. Sleep, mood and energy shape the rest, as Why We Sleep, Burnout and Rest argue, and mood journals such as Daylio show that a few taps a day are enough to see patterns later. Most apps that do this keep the data on their servers or behind a subscription. Dinpanji is growing into optional areas beyond habits, and the check-in is the first, because the patterns screen that comes next needs its data.

## Decision

- **Optional, off by default.** A new **Areas** section in Settings turns the check-in on. Habits stay the whole app for anyone who leaves it off. The switch is a synced value, `dayLogOn`.
- **One row per day.** A new `daylog` table, keyed by the day, holds mood (1 to 5), energy (1 to 5), minutes slept the night before and one word. 0 or an empty word means not logged. Each field is its own cell, so mood logged on the phone and sleep added on the web merge into one day. A day with nothing left is removed.
- **Ten seconds.** The card on Today saves each tap at once. Mood and energy are a row of five chips each; sleep starts at 7 hours and moves in half hours from 1 to 16; the word is up to 32 characters. Done folds the card into one line with Change.
- **Kind, never a score.** The card shows plain averages for the last seven days once two days are logged. When the average of the last three moods in the past week is 2 or lower, the card says the pet is staying close. One hard day after good ones changes nothing, and the pet's mood and growth still come only from habits.
- **It travels with the data.** Check-ins are in the JSON export and import. Importing never replaces a day that already has one.

## Trade-offs

- One check-in a day, not morning and evening. Energy changes during the day, but a second prompt doubles the effort, and the patterns only need one point a day.
- Sleep can be filled in from Health Connect or Apple Health. After a first tap on **Fill in from**, last night's sleep fills in each time Today opens, but only while the day's sleep is empty, so a number typed by hand always wins. "Last night" is sleep between 18:00 the evening before and 14:00 on the day, counted once where a phone and a watch overlap, and only time asleep when the store says which time that was. Apple Health never says whether reading was allowed, so a refusal just leaves sleep empty.
- No chart yet; the patterns screen will add one.
