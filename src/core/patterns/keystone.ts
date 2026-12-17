/**
 * The Power of Habit's keystone habit: the one whose done days go with more of the others done too.
 * Like the other patterns, it says what goes together, never what causes what.
 */
import { addDays, type DayKey } from '../dates';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import { isPlannedOn } from '../habits/schedule';
import type { Habit } from '../habits/types';
import { compare, PATTERN_WINDOW_DAYS } from './patterns';

/** Days needed both with the habit done and without it. */
export const MIN_KEYSTONE_DAYS = 7;
/** Smallest difference worth naming, as a share of the other habits. */
export const MIN_KEYSTONE_LIFT = 0.15;

export interface Keystone {
  habit: Habit;
  /** Share of the other planned habits done on days with this one, and on days without it, from 0 to 1. */
  withShare: number;
  withoutShare: number;
}

/** `logs` should hold pauses as rest days, as useLogs gives them. */
export function findKeystone(habits: readonly Habit[], logs: Map<string, HabitLog>, today: DayKey): Keystone | null {
  const active = habits.filter((h) => !h.archived);
  const withShares = new Map<string, number[]>();
  const withoutShares = new Map<string, number[]>();
  // Today isn't over, so it would count what is still to come as missed.
  for (let back = 1; back < PATTERN_WINDOW_DAYS; back += 1) {
    const day = addDays(today, -back);
    const planned = active
      .filter((h) => day >= h.startDay && !logFor(logs, h.id).rests.has(day) && isPlannedOn(h.schedule, day))
      .map((h) => ({ id: h.id, done: isDoneOn(h, logFor(logs, h.id), day) }));
    if (planned.length < 2) continue;
    const done = planned.filter((p) => p.done).length;
    for (const p of planned) {
      const side = p.done ? withShares : withoutShares;
      side.set(p.id, [...(side.get(p.id) ?? []), (done - (p.done ? 1 : 0)) / (planned.length - 1)]);
    }
  }
  let best: Keystone | null = null;
  for (const habit of active) {
    if (habit.kind === 'avoid') continue;
    const found = compare(withShares.get(habit.id) ?? [], withoutShares.get(habit.id) ?? [], MIN_KEYSTONE_LIFT);
    if (!found || found.withAvg < found.withoutAvg || Math.min(found.daysWith, found.daysWithout) < MIN_KEYSTONE_DAYS) continue;
    if (!best || found.withAvg - found.withoutAvg > best.withShare - best.withoutShare)
      best = { habit, withShare: found.withAvg, withoutShare: found.withoutAvg };
  }
  return best;
}
