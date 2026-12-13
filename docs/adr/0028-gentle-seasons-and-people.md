# 28. Gentle seasons and people

Date: 2026-12-13. Status: accepted.

## Context

Ikigai, Wabi-Sabi (Beth Kempton) and Wintering (Katherine May) all say the same thing about long effort: life has seasons, imperfection is normal, and slowing down for a while is part of keeping going. Habit apps treat a week in bed with fever the same as a week of not trying, so the streak breaks and many people never come back. Dinpanji already had rest days for one habit or one day; it had nothing for a stretch of days.

The Good Life (Waldinger and Schulz), drawn from the Harvard Study of Adult Development, found that warm relationships predict a long, healthy life better than anything else the study measured, and that they are kept up by small, regular acts rather than big ones. Ikigai's moai, the small group that meets for life, makes the same point. Habit apps track exercise and water but not the people in your life.

## Decision

- **Gentle seasons for everyone.** A season is not an optional area; it sits in Settings beside the habit limit and on Today while it lasts. The `pauses` table holds each season with its first day, its last day ('' while open), a reason (unwell, travelling, a hard stretch, caring for someone, something else) and a short note.
- **Every paused day is a rest day for every habit.** `useLogs` adds the paused days to each habit's rest days, so strength, stats, patterns and Never miss twice all see a rest without any change of their own. The pet treats the days like planned rest days. Reminders are cleared while a season covers today and scheduled again once it ends and the app next opens.
- **Starting and ending.** A season can start yesterday, today or tomorrow and last three days, a week, two weeks, or until you end it. Ending it stops it at yesterday, so today counts again; ending one that hasn't started removes it. Seasons never overlap, and an open one stops counting after 90 days so one left on by mistake can't hide months of habits. After two weeks the Today card says gently that you can come back whenever you're ready.
- **People as an optional area,** off by default and turned on with the synced value `peopleOn`. The `people` table holds a name, how often you'd like to be in touch (no reminder, every week, two weeks, month or three months), whether this is someone you could call at 3 a.m., a note, and the day they were added. The `contacts` table holds each time you were in touch (met, talked, wrote or helped) with the day. Up to 50 people.
- **No scores for friendships.** The app only notices when someone has been quiet longer than you asked for, counting from the day they were added until the first contact. Today shows one such name at a time with In touch today. The People screen shows your 3 a.m. people, or asks whether there is someone, and how many people you were in touch with this week.
- **The pet's carer trait** grows with each day you were in touch with someone.
- **Export and import** carry all three tables. On import a season, person or contact you already have keeps yours, a season that overlaps one of yours is left out, and a contact for someone missing from both the file and the app is skipped.
- **Room on the web app.** The reminder, Health and snapshot keepers and the habit form now load after the first paint, which made room for these features under the 400 KB first-load ceiling.

## Trade-offs

- People stays on your devices and in your encrypted sync, but names of people are personal data about others; the app never reads contacts from the phone and never sends a message for you.
- Reminders paused by a season only come back once the app is opened after it ends, because a phone can't wake the app to reschedule them.
- A season changes how past days count, so starting one from yesterday can lift a habit's strength. That is the point: a day lost to illness shouldn't count against you.
