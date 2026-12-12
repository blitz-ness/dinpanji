import { addDays, type DayKey } from '../dates';
import { normaliseHabit } from '../habits/habit';
import type { CheckIn, Habit, RestDay } from '../habits/types';

export const TODAY: DayKey = '2026-12-12'; // a Saturday

export function habit(overrides: Partial<Habit> & Record<string, unknown> = {}): Habit {
  return normaliseHabit(String(overrides.id ?? 'h1'), { name: 'Read', startDay: addDays(TODAY, -100), ...overrides }, TODAY);
}

export function checkIn(day: DayKey, amount = 1, extra: Partial<CheckIn> = {}): CheckIn {
  return { habitId: 'h1', day, device: 'a', amount, tiny: false, at: 0, ...extra };
}

export function rest(day: DayKey, habitId = 'h1'): RestDay {
  return { habitId, day };
}

/** Check-ins for every day in [from, to], both included. */
export function everyDay(from: DayKey, to: DayKey, amount = 1): CheckIn[] {
  const out: CheckIn[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(checkIn(d, amount));
  return out;
}
