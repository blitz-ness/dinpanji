/**
 * Patterns from the daily check-in, worked out on the device: which days go
 * with a better mood, more energy or longer focus. It compares the average
 * on days with something (a habit done, a good night's sleep) against days
 * without it, and only reports a difference that is both large enough to
 * notice and steady enough not to be chance. It never says one thing causes
 * another.
 */
import { addDays, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { isDoneOn, type HabitLog } from '../habits/log';
import { isPlannedOn } from '../habits/schedule';
import type { Habit } from '../habits/types';

/** Days looked back over. */
export const PATTERN_WINDOW_DAYS = 90;
/** Check-ins needed before any pattern shows. */
export const MIN_LOGGED_DAYS = 14;
/** Days needed on each side of a comparison. */
export const MIN_GROUP_DAYS = 5;
/** Smallest difference worth showing, in points on the 1 to 5 scale. */
export const MIN_SCALE_DIFFERENCE = 0.5;
/** Smallest difference worth showing in focus, in minutes a day. */
export const MIN_FOCUS_DIFFERENCE = 15;
/** How steady a difference must be: Welch's t, roughly "unlikely to be chance". */
export const MIN_T = 2;
/** Hours of sleep the sleep comparison splits at (Why We Sleep's seven). */
export const GOOD_SLEEP_MINUTES = 7 * 60;
/** Minutes of focus the focus comparison splits at. */
export const GOOD_FOCUS_MINUTES = 60;
export const MAX_PATTERNS = 5;

export type Outcome = 'mood' | 'energy' | 'focus';

export type Factor = { kind: 'sleep' } | { kind: 'focus' } | { kind: 'oneThing' } | { kind: 'habit'; habitId: string; name: string };

export interface Pattern {
  factor: Factor;
  outcome: Outcome;
  /** Average outcome on days with the factor, and without it. */
  withAvg: number;
  withoutAvg: number;
  daysWith: number;
  daysWithout: number;
  /** How steady the difference is; larger is steadier. */
  strength: number;
}

export interface PatternInput {
  logs: readonly DayLog[];
  habits: readonly Habit[];
  habitLogs: ReadonlyMap<string, HabitLog>;
  /** Focus minutes per day. */
  focusByDay: ReadonlyMap<DayKey, number>;
  /** Days with a one thing picked, and whether it was done. */
  oneThings: ReadonlyMap<DayKey, boolean>;
  today: DayKey;
}

export interface PatternResult {
  /** Days in the window with mood or energy logged. */
  loggedDays: number;
  patterns: Pattern[];
}

function mean(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function variance(values: readonly number[], m: number): number {
  if (values.length < 2) return 0;
  return values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1);
}

/** Compares two groups; null when either is too small or the gap too small or too noisy. */
export function compare(withValues: readonly number[], withoutValues: readonly number[], minDifference: number) {
  if (withValues.length < MIN_GROUP_DAYS || withoutValues.length < MIN_GROUP_DAYS) return null;
  const a = mean(withValues);
  const b = mean(withoutValues);
  const diff = a - b;
  if (Math.abs(diff) < minDifference) return null;
  const se = Math.sqrt(variance(withValues, a) / withValues.length + variance(withoutValues, b) / withoutValues.length);
  const strength = se === 0 ? Number.POSITIVE_INFINITY : Math.abs(diff) / se;
  if (strength < MIN_T) return null;
  return { withAvg: a, withoutAvg: b, daysWith: withValues.length, daysWithout: withoutValues.length, strength };
}

export function findPatterns(input: PatternInput): PatternResult {
  const from = addDays(input.today, -(PATTERN_WINDOW_DAYS - 1));
  const logs = input.logs.filter((l) => l.day >= from && l.day <= input.today && (l.mood > 0 || l.energy > 0));
  if (logs.length < MIN_LOGGED_DAYS) return { loggedDays: logs.length, patterns: [] };

  const found: Pattern[] = [];
  const test = (factor: Factor, has: (log: DayLog) => boolean | null) => {
    for (const outcome of ['mood', 'energy'] as const) {
      const yes: number[] = [];
      const no: number[] = [];
      for (const log of logs) {
        const value = log[outcome];
        if (value === 0) continue;
        const h = has(log);
        if (h === null) continue;
        (h ? yes : no).push(value);
      }
      const c = compare(yes, no, MIN_SCALE_DIFFERENCE);
      if (c) found.push({ factor, outcome, ...c });
    }
  };

  test({ kind: 'sleep' }, (log) => (log.sleep > 0 ? log.sleep >= GOOD_SLEEP_MINUTES : null));
  test({ kind: 'focus' }, (log) => (input.focusByDay.get(log.day) ?? 0) >= GOOD_FOCUS_MINUTES);
  test({ kind: 'oneThing' }, (log) => input.oneThings.get(log.day) ?? null);

  for (const habit of input.habits) {
    if (habit.archived || habit.kind === 'avoid') continue;
    const habitLog = input.habitLogs.get(habit.id);
    if (!habitLog) continue;
    test({ kind: 'habit', habitId: habit.id, name: habit.name }, (log) => {
      if (log.day < habit.startDay || habitLog.rests.has(log.day) || !isPlannedOn(habit.schedule, log.day)) return null;
      return isDoneOn(habit, habitLog, log.day);
    });
  }

  // Sleep and focus: do longer nights go with longer focus?
  const yes: number[] = [];
  const no: number[] = [];
  for (const log of logs) {
    if (log.sleep === 0) continue;
    (log.sleep >= GOOD_SLEEP_MINUTES ? yes : no).push(input.focusByDay.get(log.day) ?? 0);
  }
  const focus = compare(yes, no, MIN_FOCUS_DIFFERENCE);
  if (focus && (focus.withAvg > 0 || focus.withoutAvg > 0)) found.push({ factor: { kind: 'sleep' }, outcome: 'focus', ...focus });

  found.sort((a, b) => b.strength - a.strength || Math.abs(b.withAvg - b.withoutAvg) - Math.abs(a.withAvg - a.withoutAvg));
  return { loggedDays: logs.length, patterns: found.slice(0, MAX_PATTERNS) };
}

/** The last `days` days, oldest first, with mood and energy where logged. */
export function recentDays(logs: readonly DayLog[], today: DayKey, days = 14): { day: DayKey; mood: number; energy: number }[] {
  const byDay = new Map(logs.map((l) => [l.day, l]));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const log = byDay.get(day);
    out.push({ day, mood: log?.mood ?? 0, energy: log?.energy ?? 0 });
  }
  return out;
}
