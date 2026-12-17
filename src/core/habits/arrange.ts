/**
 * Putting habits in your own order: one list with a heading for each part of the day and the habits
 * under it. Moving a habit past a heading moves it to that part of the day.
 */
import { byDay } from './today';
import { TIMES_OF_DAY, type Habit, type TimeOfDay } from './types';

export type Slot = { part: TimeOfDay; habit?: undefined } | { part?: undefined; habit: Habit };

export interface Placed {
  id: string;
  timeOfDay: TimeOfDay;
  order: number;
}

/** Every habit in use, in the order Today shows them, with all four headings, also over an empty part. */
export function slotsOf(habits: readonly Habit[], byHand: boolean): Slot[] {
  return TIMES_OF_DAY.flatMap((part) => [
    { part },
    ...habits
      .filter((h) => !h.archived && h.timeOfDay === part)
      .sort(byDay(byHand))
      .map((habit) => ({ habit })),
  ]);
}

/** Moves one habit. The first heading stays first, so every habit is always under one. */
export function moveSlot(slots: readonly Slot[], from: number, to: number): Slot[] {
  const out = [...slots];
  if (!slots[from]?.habit) return out;
  const [slot] = out.splice(from, 1);
  out.splice(Math.max(1, Math.min(slots.length - 1, to)), 0, slot!);
  return out;
}

/** Where each habit now belongs: its part of the day and its place in the whole list. */
export function placesOf(slots: readonly Slot[]): Placed[] {
  let timeOfDay: TimeOfDay = TIMES_OF_DAY[0];
  const out: Placed[] = [];
  for (const slot of slots) {
    if (slot.habit) out.push({ id: slot.habit.id, timeOfDay, order: out.length });
    else timeOfDay = slot.part;
  }
  return out;
}
