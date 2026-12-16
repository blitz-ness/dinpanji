# 58. A simpler app: three parts on Today, one home for each tool

Date: 2026-12-16. Status: accepted. Replaces the Today layouts of ADR 52 and
ADR 54, and the Me tab of ADR 53. Builds on ADR 57 (the animated pet).

## Context

The features were there, but Today showed up to a dozen cards at once, the
same tool could be opened from three places, and first set-up asked a page of
questions before the first habit. The owner asked for as little friction as
possible, with Duolingo as the reference for character and celebration.

## Decision

- **Today has three parts.** The pet with one speech bubble, the next habit as
  a large card, and the rest as a compact list. Everything that used to be a
  card of its own takes turns in the bubble; `core/pet/bubble.ts` decides which
  one speaks, so it is tested. Finished and not-due habits fold away.
- **Set-up is three taps:** one goal, one suggested habit, start. Questions
  about the person's day come later, from the bubble, and can be closed.
- **A new habit takes three taps:** an idea fills the form, and the rest waits
  under When and More options.
- **Tabs are Today, Trends, Life and Pet.** Each tool has one home. Life offers
  one area that is still off at a time instead of a list of switches.
- **Moments.** Finishing the day and growing a stage fill the screen once,
  with the pet and one button. `core/pet/moment.ts` decides when: only doing a
  habit finishes a day, and undoing and redoing one does not repeat it.
- **Own icons.** Habits still store an emoji, so data, sync, notifications and
  the widget don't change. `ui/icons` draws 127 of them in the app's style and
  shows any other emoji as it is.
- **What we don't take from Duolingo:** lost streaks, hearts, leagues and
  guilt. See DESIGN.md.
- **One lazy chunk.** On the web, a module that two lazy chunks share moves
  into every page's first load. The pet, the tabs other than Trends, set-up,
  the new-habit screen, the profile and health therefore share `ui/chunk.ts`,
  and the pet's drawing is only imported by `ui/pet/Pet.tsx`.

## Consequences

- Some things take one more tap than before: the day's check-in, energy and
  the Charge details open from the bubble, Life or Trends.
- The bubble says one thing at a time, so a low-priority hint can go unseen on
  a busy day.
- A new screen that uses the pet should join `ui/chunk.ts`, or the web's first
  load grows.
