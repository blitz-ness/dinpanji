import type { DayTotal } from './log';
import type { Habit } from './types';

/**
 * What a check-in action does to the stored data. Each device only adds to
 * its own row, so two phones checking in at once both count; clearing a day
 * removes every device's row for it.
 */
export type CheckInChange =
  | { type: 'clear' }
  | { type: 'add'; amount: number }
  | { type: 'tiny' };

/** How much one step adds on the habit's detail screen. */
export function stepFor(habit: Habit): number {
  return habit.kind === 'minutes' ? 5 : 1;
}

/**
 * The one-tap action on the Today screen.
 * - Done-or-not habits toggle.
 * - Counted habits add one each tap ("one more glass").
 * - Timed habits fill the rest of the target on the first tap and clear on the next.
 */
export function tapChange(habit: Habit, total: DayTotal | null): CheckInChange {
  const amount = total?.amount ?? 0;
  const done = total !== null && (total.tiny || amount >= Math.max(1, habit.target));
  switch (habit.kind) {
    case 'check':
    case 'avoid':
      return done ? { type: 'clear' } : { type: 'add', amount: 1 };
    case 'count':
      return { type: 'add', amount: 1 };
    case 'minutes':
      return done ? { type: 'clear' } : { type: 'add', amount: Math.max(1, habit.target - amount) };
  }
}

/**
 * The new amount for this device's own row after adding `delta` (which may be
 * negative). The day's total never goes below zero: a decrease larger than
 * this device's own share takes the rest from the other devices' rows.
 */
export function applyDelta(
  ownAmount: number,
  othersAmount: number,
  delta: number,
): { own: number; takeFromOthers: number } {
  const own = ownAmount + delta;
  if (own >= 0) return { own, takeFromOthers: 0 };
  return { own: 0, takeFromOthers: Math.min(othersAmount, -own) };
}
