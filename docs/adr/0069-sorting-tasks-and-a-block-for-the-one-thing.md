# 69. Sorting tasks, and a block for the one thing

Date: 2026-12-17. Status: accepted.

## Context

The planner had no way to say what matters (The 7 Habits, Eat That Frog), the
day's one thing had no time of its own (The ONE Thing), and kept lines stayed in
Reading, away from the work they could help with (Building a Second Brain).

## Decision

- **Two optional cells on a task, `important` and `urgent`.** Without them a task
  was never sorted, which is not the same as being neither. Untimed tasks follow
  the square they are in; timed blocks keep their time.
- **Sorting is one question per task,** answered by tapping a square. The last
  square asks "Let it go?" and deletes nothing.
- **The one thing's block has a fixed id, `one|<day>`,** so two devices that make
  it at once end with one. Its words and tick are kept the same in both places
  while the block is on that day. Moved to another day, it is an ordinary task.
- **A kept line links to this quarter's aim, not to a project.** The app has no
  projects, and the aim is the closest thing people already write down.

## Consequences

- A tick on one device and new words on another, made at the same moment offline,
  can leave the two copies of the one thing apart until the next change to either.
- Older versions of the app ignore the new cells and keep them.
