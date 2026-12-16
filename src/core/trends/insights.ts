/** What the Trends page and a habit's page say beyond the bars: full days, best runs, when things get done and what is moving. */
import { addDays, dayRange, maxDay, startOfWeek, weekday, type DayKey } from '../dates';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import { hasFixedDays, isPlannedOn } from '../habits/schedule';
import { completionRate, DAY_PARTS, dayPartOf, type DaySummary, type HeatCell } from '../habits/stats';
import type { CheckIn, Habit } from '../habits/types';

export interface Highlights {
  /** Check-offs in the range. */
  done: number;
  /** Days with everything planned done. */
  fullDays: number;
  /** The most full days in a row; days with nothing planned don't break it. */
  bestRun: number;
  /** The weekday with the highest rate (0 = Sunday), or null with nothing done. */
  bestWeekday: number | null;
}

export function highlights(days: readonly DaySummary[]): Highlights {
  const out: Highlights = { done: 0, fullDays: 0, bestRun: 0, bestWeekday: null };
  const done = new Array<number>(7).fill(0);
  const planned = new Array<number>(7).fill(0);
  let run = 0;
  for (const d of days) {
    out.done += d.done;
    if (d.planned === 0) continue;
    const w = weekday(d.day);
    done[w]! += d.done;
    planned[w]! += d.planned;
    run = d.done >= d.planned ? run + 1 : 0;
    if (run > 0) out.fullDays += 1;
    out.bestRun = Math.max(out.bestRun, run);
  }
  let best = 0;
  planned.forEach((p, w) => {
    const rate = p === 0 ? 0 : done[w]! / p;
    if (rate > best) {
      best = rate;
      out.bestWeekday = w;
    }
  });
  return out;
}

/** Check-ins by part of the day (rows, as in DAY_PARTS) and weekday (columns, 0 = Sunday). */
export function rhythmGrid(checkIns: Iterable<CheckIn>, from: DayKey, to: DayKey): number[][] {
  const grid = DAY_PARTS.map(() => new Array<number>(7).fill(0));
  for (const c of checkIns) {
    if (c.day < from || c.day > to || !(c.amount > 0 || c.tiny) || !(c.at > 0)) continue;
    grid[DAY_PARTS.indexOf(dayPartOf(new Date(c.at).getHours()))]![weekday(c.day)]! += 1;
  }
  return grid;
}

/** Every habit together as a calendar: each day's share done, in weeks, oldest first. `days` ends today. */
export function dayMap(days: readonly DaySummary[], today: DayKey, weeks: number, weekStart: number): HeatCell[][] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const first = addDays(startOfWeek(today, weekStart), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const day = addDays(first, w * 7 + i);
      const d = byDay.get(day);
      const planned = (d?.planned ?? 0) > 0;
      return { day, value: d && planned ? d.done / d.planned : null, rest: false, planned };
    }),
  );
}

export interface HabitChange {
  habit: Habit;
  rate: number | null;
  /** This range's rate minus the one before, or null when the habit is too new to compare. */
  change: number | null;
}

export function habitChanges(habits: readonly Habit[], logs: Map<string, HabitLog>, today: DayKey, n: number): HabitChange[] {
  return habits.map((habit) => {
    const log = logFor(logs, habit.id);
    const start = addDays(today, 1 - n);
    const rate = completionRate(habit, log, start, today, today);
    const before = habit.startDay <= addDays(start, -n) ? completionRate(habit, log, addDays(start, -n), addDays(start, -1), today) : null;
    return { habit, rate, change: rate !== null && before !== null ? rate - before : null };
  });
}

/** The most planned days done in a row, ever. Rest days don't break it, nor does an unfinished today. Null for flexible schedules. */
export function longestRun(habit: Habit, log: HabitLog, today: DayKey): number | null {
  if (!hasFixedDays(habit.schedule) || habit.startDay > today) return null;
  let run = 0;
  let best = 0;
  for (const day of dayRange(habit.startDay, today)) {
    if (!isPlannedOn(habit.schedule, day) || log.rests.has(day)) continue;
    if (isDoneOn(habit, log, day)) run += 1;
    else if (day !== today) run = 0;
    best = Math.max(best, run);
  }
  return best;
}

/** How often a habit got done on each weekday over the last `weeks` weeks, or null where it wasn't planned. */
export function weekdayRates(habit: Habit, log: HabitLog, today: DayKey, weeks: number): (number | null)[] {
  const done = new Array<number>(7).fill(0);
  const planned = new Array<number>(7).fill(0);
  const fixed = hasFixedDays(habit.schedule);
  const from = maxDay(habit.startDay, addDays(today, 1 - weeks * 7));
  for (const day of from > today ? [] : dayRange(from, today)) {
    if ((fixed && !isPlannedOn(habit.schedule, day)) || log.rests.has(day)) continue;
    const is = isDoneOn(habit, log, day);
    if (day === today && !is) continue;
    planned[weekday(day)]! += 1;
    if (is) done[weekday(day)]! += 1;
  }
  return planned.map((p, w) => (p === 0 ? null : done[w]! / p));
}
