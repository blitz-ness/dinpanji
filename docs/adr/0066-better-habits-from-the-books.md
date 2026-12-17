# 66. Replacements, a keystone habit, an idea map and pacts

Date: 2026-12-17. Status: accepted.

## Context

Measured against the books the app draws on, four ideas about habits were
missing: swap a bad habit's routine instead of fighting it (The Power of Habit,
Atomic Habits), find the habit the others follow (The Power of Habit), choose
by effect and ease (Tiny Habits), and promise someone (Indistractable).

## Decision

- **A replacement is a link, not a new kind of habit.** A habit you're breaking
  stores `insteadId`. After an urge is logged, that habit is one tap away. A
  link to a deleted or archived habit is ignored.
- **The keystone habit is named only on enough evidence.** Trends compares the
  share of the other planned habits done on days with and without each habit,
  over 90 days. It needs 7 days on each side and a gap of 15 points. It says
  what goes together and claims no cause.
- **The idea map is thrown away.** Placing ideas by how much they help and how
  easy they are only fills the form, so nothing is stored or synced.
- **A pact travels as a message.** The friend needs no app or account, and there
  is no server. The habit stores the friend's name, the dates and the stake,
  and the person sends every message from the phone's share menu. A pact that
  wasn't kept is not marked as a failure.

## Consequences

- The friend can't see progress unless it is sent to them. Shared challenges
  inside the app would need a way to connect two people, and are put off.
- Older versions of the app drop `insteadId` and `pact` from what they show, but
  sync keeps the cells.
