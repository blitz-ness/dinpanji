/**
 * The weekly review (Getting Things Done's weekly review; Make Time's
 * Reflect): a few minutes once a week to see wins and misses, make a habit
 * bigger or smaller, and pick next week's one thing (The ONE Thing).
 */
import { addDays, dayRange, startOfWeek, type DayKey } from '../dates';
import { isDoneOn, logFor, type HabitLog } from './log';
import { completionRate } from './stats';
import type { Habit, Schedule } from './types';

export const MAX_ONE_THING_LENGTH = 120;
export const MAX_REVIEW_NOTE_LENGTH = 500;
/** A week at or above this share of the target is a win. */
export const WIN_RATE = 0.8;
/** A week below this share is a miss, and the habit is offered a smaller version. */
export const MISS_RATE = 0.5;
const MAX_TARGET = 10_000;

/** A finished review, one per week, stored under the first day of the week it looks back on. */
export interface WeekReview {
  weekStart: DayKey;
  /** The local day the review was done. */
  day: DayKey;
  /** What matters most next week. */
  oneThing: string;
  note: string;
}

export type ReviewVerdict = 'win' | 'steady' | 'miss';

/** A change to offer: a bigger or smaller target, more or fewer times, or just doing the tiny version. */
export type ScaleSuggestion =
  | { direction: 'up' | 'down'; change: 'target'; target: number }
  | { direction: 'up' | 'down'; change: 'times'; schedule: Schedule }
  | { direction: 'down'; change: 'tiny' };

export interface HabitWeek {
  habit: Habit;
  /** Share of the week's target met, 0 to 1. */
  rate: number;
  /** Days in the week with the habit done. */
  doneDays: number;
  verdict: ReviewVerdict;
  suggestion: ScaleSuggestion | null;
}

export interface WeekSummary {
  weekStart: DayKey;
  weekEnd: DayKey;
  /** Habits that had something planned in the week, best first. */
  habits: HabitWeek[];
  /** Days in the week with at least one habit done. */
  activeDays: number;
  /** Average share across habits, or null when nothing was planned. */
  overall: number | null;
}

/** The week a review on `today` looks back on: the last full week. */
export function reviewWeek(today: DayKey, weekStart: number): { start: DayKey; end: DayKey } {
  const start = addDays(startOfWeek(today, weekStart), -7);
  return { start, end: addDays(start, 6) };
}

function biggerTarget(target: number): number {
  return Math.min(MAX_TARGET, Math.max(target + 1, Math.round(target * 1.1)));
}

function smallerTarget(target: number): number {
  return Math.max(1, Math.min(target - 1, Math.round(target * 0.75)));
}

/** What to offer for a habit after a week, or null when it should stay as it is. */
export function suggestScale(habit: Habit, verdict: ReviewVerdict, rate: number): ScaleSuggestion | null {
  const usesTarget = habit.kind === 'count' || habit.kind === 'minutes';
  const s = habit.schedule;
  if (verdict === 'win' && rate >= 1) {
    // A full week: the habit is ready to grow a little (Atomic Habits: improve by small steps).
    if (usesTarget && habit.target < MAX_TARGET) return { direction: 'up', change: 'target', target: biggerTarget(habit.target) };
    if (s.type === 'perWeek' && s.times < 7) return { direction: 'up', change: 'times', schedule: { ...s, times: s.times + 1 } };
    if (s.type === 'perMonth' && s.times < 30) return { direction: 'up', change: 'times', schedule: { ...s, times: s.times + 1 } };
    return null;
  }
  if (verdict === 'miss') {
    // Never a warning: make it easier, so the next week can be a win.
    if (usesTarget && habit.target > 1) return { direction: 'down', change: 'target', target: smallerTarget(habit.target) };
    if (s.type === 'perWeek' && s.times > 1) return { direction: 'down', change: 'times', schedule: { ...s, times: s.times - 1 } };
    if (s.type === 'perMonth' && s.times > 1) return { direction: 'down', change: 'times', schedule: { ...s, times: s.times - 1 } };
    if (habit.tiny.trim().length > 0) return { direction: 'down', change: 'tiny' };
  }
  return null;
}

/** The habit with the suggestion applied. A tiny-version suggestion changes nothing stored. */
export function applySuggestion(habit: Habit, suggestion: ScaleSuggestion): Habit {
  switch (suggestion.change) {
    case 'target':
      return { ...habit, target: suggestion.target };
    case 'times':
      return { ...habit, schedule: suggestion.schedule };
    case 'tiny':
      return habit;
  }
}

/** Wins and misses for the week starting `start`. Archived habits and habits that started later are left out. */
export function summariseWeek(habits: Habit[], logs: Map<string, HabitLog>, start: DayKey, today: DayKey): WeekSummary {
  const end = addDays(start, 6);
  const days = dayRange(start, end).filter((d) => d <= today);
  const weeks: HabitWeek[] = [];
  const active = new Set<DayKey>();
  for (const habit of habits) {
    if (habit.archived || habit.startDay > end) continue;
    const log = logFor(logs, habit.id);
    const done = days.filter((d) => isDoneOn(habit, log, d));
    for (const d of done) active.add(d);
    const rate = completionRate(habit, log, start, end, today);
    if (rate === null) continue;
    const verdict: ReviewVerdict = rate >= WIN_RATE ? 'win' : rate < MISS_RATE ? 'miss' : 'steady';
    weeks.push({ habit, rate, doneDays: done.length, verdict, suggestion: suggestScale(habit, verdict, rate) });
  }
  weeks.sort((a, b) => b.rate - a.rate || a.habit.order - b.habit.order);
  const overall = weeks.length === 0 ? null : weeks.reduce((sum, w) => sum + w.rate, 0) / weeks.length;
  return { weekStart: start, weekEnd: end, habits: weeks, activeDays: active.size, overall };
}

/** A lighter week is offered only with at least this many habits, so one is always left. */
export const LIGHTER_MIN_HABITS = 3;

/**
 * Slow Productivity and Burnout: when most of a week slipped, doing fewer
 * things helps more than trying harder. Returns the habit that went least
 * well, to put aside for now, or null when the week was fine or there are
 * too few habits.
 */
export function lighterWeek(summary: WeekSummary): HabitWeek | null {
  if (summary.overall === null || summary.overall >= MISS_RATE) return null;
  if (summary.habits.length < LIGHTER_MIN_HABITS) return null;
  return summary.habits[summary.habits.length - 1] ?? null;
}

/**
 * The week waiting for a review, or null. A review is offered from the first
 * day of a new week until it is done, and only when some habit was being
 * tracked in the week before.
 */
export function reviewDue(
  habits: Habit[],
  reviews: Iterable<Pick<WeekReview, 'weekStart'>>,
  today: DayKey,
  weekStart: number,
): DayKey | null {
  const { start, end } = reviewWeek(today, weekStart);
  for (const review of reviews) if (review.weekStart === start) return null;
  return habits.some((h) => !h.archived && h.startDay <= end) ? start : null;
}

/** This week's one thing: what the last review picked for the week now running. */
export function currentOneThing(reviews: Iterable<WeekReview>, today: DayKey, weekStart: number): string | null {
  const { start } = reviewWeek(today, weekStart);
  for (const review of reviews) if (review.weekStart === start && review.oneThing.trim()) return review.oneThing.trim();
  return null;
}
