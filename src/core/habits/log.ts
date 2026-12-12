import type { DayKey } from '../dates';
import type { CheckIn, Habit, RestDay } from './types';

/** All devices' check-ins for one habit on one day, added together. */
export interface DayTotal {
  amount: number;
  tiny: boolean;
  /** Latest change on any device, in milliseconds since 1970. */
  at: number;
}

/** Fast lookups over a habit's history. Build once per data change, then read many times. */
export interface HabitLog {
  totals: Map<DayKey, DayTotal>;
  rests: Set<DayKey>;
}

const EMPTY_LOG: HabitLog = { totals: new Map(), rests: new Set() };

/** Groups check-ins and rest days by habit. Totals are the sum over devices. */
export function buildLogs(checkIns: Iterable<CheckIn>, rests: Iterable<RestDay>): Map<string, HabitLog> {
  const logs = new Map<string, HabitLog>();
  const logFor = (habitId: string) => {
    let log = logs.get(habitId);
    if (!log) {
      log = { totals: new Map(), rests: new Set() };
      logs.set(habitId, log);
    }
    return log;
  };

  for (const c of checkIns) {
    if (!(c.amount > 0) && !c.tiny) continue;
    const log = logFor(c.habitId);
    const prev = log.totals.get(c.day);
    log.totals.set(c.day, {
      amount: (prev?.amount ?? 0) + Math.max(0, c.amount),
      tiny: (prev?.tiny ?? false) || c.tiny,
      at: Math.max(prev?.at ?? 0, c.at),
    });
  }
  for (const r of rests) logFor(r.habitId).rests.add(r.day);
  return logs;
}

export function logFor(logs: Map<string, HabitLog>, habitId: string): HabitLog {
  return logs.get(habitId) ?? EMPTY_LOG;
}

/** How much of the day's target was reached, from 0 to 1. The tiny version counts as complete. */
export function completionOn(habit: Habit, log: HabitLog, day: DayKey): number {
  const total = log.totals.get(day);
  if (!total) return 0;
  if (total.tiny) return 1;
  const target = Math.max(1, habit.target);
  return Math.min(1, total.amount / target);
}

export function isDoneOn(habit: Habit, log: HabitLog, day: DayKey): boolean {
  return completionOn(habit, log, day) >= 1;
}

/**
 * Days on which at least one habit was checked in. The pet grows with this
 * count, so it only ever goes up.
 */
export function activeDays(checkIns: Iterable<CheckIn>): number {
  const days = new Set<DayKey>();
  for (const c of checkIns) if (c.amount > 0 || c.tiny) days.add(c.day);
  return days.size;
}
