# 24. Plan the day

Date: 2026-12-13. Status: accepted.

## Context

Habits and the one thing cover what repeats and what matters most, but a day also holds errands, replies and work blocks. Getting Things Done says to get every loose task out of your head into one inbox, then decide where each goes. Deep Work and Make Time say to protect long blocks for the work that matters, at the hour you think best. Four Thousand Weeks and Essentialism say a day holds less than we plan, so the list should say when it is too full. Full task managers do all this and much more, and most people stop keeping them up.

## Decision

- **Optional, off by default.** Turned on in Settings under Areas, with the synced value `planOn`. When on, Today gets a **Plan for today** card under the one thing, and a planner screen holds the inbox, today and tomorrow.
- **One table for the inbox and the days.** A `plan` table holds each task with its text, day (`''` for the inbox), start (minutes after midnight or `-1`), length, deep work flag, done time, life area and when it was added. Each field is its own cell, so ticking a task on one device and moving it on another both stay.
- **Two seconds to capture.** The inbox field adds a task on Enter and keeps the keyboard open. Each inbox task goes to today, tomorrow or away with one tap. Today's card has its own field that adds straight to today.
- **Frog first, then blocks.** When today's one thing is marked as the frog and still open, the card names it first. Timed tasks come in time order, then the rest in the order they were added. Blocks that overlap are marked.
- **Deep work at your best hour.** Marking a task as deep work makes it 90 minutes and puts it at the first free time from the hour you have focused most in the last 30 days, worked out from focus sessions (9:00 until there are five). Its Focus button opens the focus timer at the block's length.
- **A day can only hold so much.** The planner adds up the lengths of the day's tasks and says plainly when they pass the limit, 6 hours unless changed, so the person can choose what waits. Unfinished tasks from the last week are offered for today with one tap, never moved on their own.
- **The weekly review looks ahead.** With the planner or compass on, the review ends with what waits in the inbox, what is left over, the quarter's aim and the life areas that had no time this week.
- **Area strings load on demand.** The strings for the check-in, patterns, compass and planner moved to their own files. On the web they are fetched the first time an area shows, so the first load stays the same for people who never turn one on. The area cards on Today and Stats are split out the same way.

## Trade-offs

- No projects, subtasks, due dates or repeating tasks. Habits already repeat, and the one thing and aims give direction; the planner is for one day at a time.
- No calendar sync. Reading a calendar needs an account and a server or a native module per platform; time blocks live in the app.
- The best hour comes from focus sessions only, not from the check-in, because the check-in records one energy level for the whole day.
