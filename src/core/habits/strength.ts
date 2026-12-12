import { addDays, dayRange, maxDay, type DayKey } from '../dates';
import { completionOn, type HabitLog } from './log';
import { hasFixedDays, isPlannedOn, rollingWindow } from './schedule';
import type { Habit } from './types';

/**
 * Habit strength: a score from 0 to 1 that rises with each completed day and
 * decays slowly on a miss, instead of resetting like a streak.
 *
 * Each counted day moves the score a fixed share of the way toward that day's
 * result: `score = score * KEEP + result * (1 - KEEP)`. With a half-life of 13
 * counted days, doing a habit every day takes the score to 50% in about two
 * weeks and above 95% by day 66, the average time to automaticity found by
 * Lally et al. (2009). One missed day at 90% only drops it to about 85%.
 *
 * - Rest days and days a fixed schedule doesn't plan are skipped: the score
 *   holds still.
 * - Flexible schedules ("3 times a week") are judged over a rolling window:
 *   the result for a day is how much of the window's target was met.
 * - Today only counts once it is done, so an unfinished today never lowers it.
 */
export const HALF_LIFE_DAYS = 13;
const KEEP = Math.pow(0.5, 1 / HALF_LIFE_DAYS);

export interface StrengthPoint {
  day: DayKey;
  score: number;
}

/** Strength after each day from the habit's start to `today`, oldest first. */
export function strengthSeries(habit: Habit, log: HabitLog, today: DayKey): StrengthPoint[] {
  if (habit.startDay > today) return [];
  const window = rollingWindow(habit.schedule);
  const flexible = !hasFixedDays(habit.schedule);
  const points: StrengthPoint[] = [];
  let score = 0;

  // For flexible schedules, keep a running count of completed days in the window.
  const done = (day: DayKey) => (completionOn(habit, log, day) >= 1 ? 1 : 0);
  let inWindow = 0;

  for (const day of dayRange(habit.startDay, today)) {
    if (flexible) {
      inWindow += done(day);
      const leaving = addDays(day, -window.days);
      if (leaving >= habit.startDay) inWindow -= done(leaving);
    }

    const isToday = day === today;
    const rest = log.rests.has(day);
    let result: number | null;
    if (rest || !isPlannedOn(habit.schedule, day)) {
      result = null;
    } else if (flexible) {
      result = Math.min(1, inWindow / window.needed);
    } else {
      result = completionOn(habit, log, day);
    }
    // An unfinished today is not judged yet.
    if (isToday && result !== null && result < 1) result = null;

    if (result !== null) score = score * KEEP + result * (1 - KEEP);
    points.push({ day, score });
  }
  return points;
}

/** Current strength from 0 to 1. */
export function strength(habit: Habit, log: HabitLog, today: DayKey): number {
  const series = strengthSeries(habit, log, today);
  return series.length > 0 ? series[series.length - 1]!.score : 0;
}

/** Strength sampled over the last `days` days, for a trend line. */
export function strengthTrend(habit: Habit, log: HabitLog, today: DayKey, days: number): StrengthPoint[] {
  const from = maxDay(habit.startDay, addDays(today, -(days - 1)));
  return strengthSeries(habit, log, today).filter((p) => p.day >= from);
}
