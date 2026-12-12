import { addDays, dayRange, maxDay, startOfWeek, type DayKey } from '../dates';
import { completionOn, isDoneOn, logFor, type HabitLog } from './log';
import { hasFixedDays, isPlannedOn, rollingWindow } from './schedule';
import type { CheckIn, Habit } from './types';

/**
 * Share of the habit's target met between `from` and `to` (both included),
 * from 0 to 1, or null when nothing was planned. Rest days don't count, and
 * neither does an unfinished `today`.
 */
export function completionRate(habit: Habit, log: HabitLog, from: DayKey, to: DayKey, today: DayKey): number | null {
  const start = maxDay(from, habit.startDay);
  if (start > to) return null;
  const days = dayRange(start, to).filter((d) => !log.rests.has(d) && !(d === today && !isDoneOn(habit, log, d)));

  if (hasFixedDays(habit.schedule)) {
    const planned = days.filter((d) => isPlannedOn(habit.schedule, d));
    if (planned.length === 0) return null;
    return planned.reduce((sum, d) => sum + completionOn(habit, log, d), 0) / planned.length;
  }

  if (days.length === 0) return null;
  const window = rollingWindow(habit.schedule);
  const expected = (window.needed * days.length) / window.days;
  const done = days.filter((d) => isDoneOn(habit, log, d)).length;
  return Math.min(1, done / expected);
}

export interface HeatCell {
  day: DayKey;
  /** 0 to 1, or null for days before the habit started or after today. */
  value: number | null;
  rest: boolean;
  planned: boolean;
}

/**
 * A calendar heatmap of the last `weeks` weeks, one array of 7 cells per week,
 * oldest week first. Weeks start on `weekStart` (0 = Sunday).
 */
export function heatmap(habit: Habit, log: HabitLog, today: DayKey, weeks: number, weekStart: number): HeatCell[][] {
  const first = addDays(startOfWeek(today, weekStart), -7 * (weeks - 1));
  const out: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, w * 7 + i);
      const inRange = day >= habit.startDay && day <= today;
      week.push({
        day,
        value: inRange ? completionOn(habit, log, day) : null,
        rest: log.rests.has(day),
        planned: isPlannedOn(habit.schedule, day),
      });
    }
    out.push(week);
  }
  return out;
}

export const DAY_PARTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export function dayPartOf(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** When in the day check-ins happen, from their local times. */
export function checkInTimes(checkIns: Iterable<CheckIn>, habitId: string): Record<DayPart, number> {
  const counts: Record<DayPart, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const c of checkIns) {
    if (c.habitId !== habitId || !(c.amount > 0 || c.tiny) || !(c.at > 0)) continue;
    counts[dayPartOf(new Date(c.at).getHours())]++;
  }
  return counts;
}

/** The part of the day with the most check-ins, or null with no data. */
export function bestDayPart(counts: Record<DayPart, number>): DayPart | null {
  let best: DayPart | null = null;
  for (const part of DAY_PARTS) if (counts[part] > 0 && (best === null || counts[part] > counts[best])) best = part;
  return best;
}

/** Days the habit was fully done, ever. */
export function totalDoneDays(habit: Habit, log: HabitLog): number {
  let n = 0;
  for (const day of log.totals.keys()) if (isDoneOn(habit, log, day)) n++;
  return n;
}

export interface DaySummary {
  day: DayKey;
  done: number;
  planned: number;
}

/**
 * For each of the last `days` days, how many fixed-schedule habits were
 * planned and done, plus any flexible habit done that day.
 */
export function dailySummary(habits: Habit[], logs: Map<string, HabitLog>, today: DayKey, days: number): DaySummary[] {
  return dayRange(addDays(today, -(days - 1)), today).map((day) => {
    let done = 0;
    let planned = 0;
    for (const habit of habits) {
      if (habit.archived || day < habit.startDay) continue;
      const log = logFor(logs, habit.id);
      if (log.rests.has(day)) continue;
      const isDone = isDoneOn(habit, log, day);
      if (hasFixedDays(habit.schedule)) {
        if (!isPlannedOn(habit.schedule, day)) continue;
        planned++;
        if (isDone) done++;
      } else if (isDone) {
        planned++;
        done++;
      }
    }
    return { day, done, planned };
  });
}
