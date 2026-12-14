/**
 * The weekly burnout check: the seven work questions of the Copenhagen
 * Burnout Inventory (Kristensen, Borritz, Villadsen & Christensen, Work &
 * Stress 2005), as published by Denmark's National Research Centre for the
 * Working Environment (NFA), which offers the scales as a free download.
 *
 * Scoring follows the PUMA study: each answer is 100, 75, 50, 25 or 0, the
 * last question ("enough energy for family and friends") is reversed, and
 * the score is the mean of the answered questions. Fewer than four answers
 * is no score. A score of 50 or more counts as high burnout in PUMA; 50 to
 * 74 moderate, 75 to 99 high and 100 severe (Borritz 2006).
 *
 * The check is the label the forecast learns from. It is not a diagnosis and
 * is never shown as one.
 *
 * Alongside it sits an optional one-tap "how drained are you today?" for the
 * days between checks.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';

export const CBI_ITEMS = ['exhausting', 'burntOut', 'frustrating', 'wornOut', 'morning', 'everyHour', 'energy'] as const;
export type CbiItem = (typeof CBI_ITEMS)[number];

/** The first three ask "to what degree"; the rest ask "how often". */
export type CbiScale = 'degree' | 'often';
export function itemScale(item: CbiItem): CbiScale {
  return CBI_ITEMS.indexOf(item) < 3 ? 'degree' : 'often';
}

/** Answers run from the strongest ("to a very high degree", "always") to the weakest. */
export const ANSWER_SCORES = [100, 75, 50, 25, 0] as const;
export const ANSWER_COUNT = ANSWER_SCORES.length;
export const REVERSED_ITEM: CbiItem = 'energy';
/** PUMA counts anyone who answers fewer than four as not having answered. */
export const MIN_ANSWERED = 4;
export const HIGH_BURNOUT = 50;
export const CHECK_EVERY_DAYS = 7;
/** A check can be taken a day early so a fixed weekday still works. */
export const CHECK_EARLY_DAYS = 1;
export const CHECKS_KEEP = 104;

/** One answer per question, as an index into ANSWER_SCORES, or null when skipped. */
export type CbiAnswers = (number | null)[];

export interface BurnoutCheck {
  day: DayKey;
  answers: CbiAnswers;
}

export type BurnoutLevel = 'low' | 'moderate' | 'high' | 'severe';

function isAnswer(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < ANSWER_COUNT;
}

export function emptyAnswers(): CbiAnswers {
  return CBI_ITEMS.map(() => null);
}

/** Repairs answers from a row: always seven, each an answer index or null. */
export function normaliseAnswers(raw: unknown): CbiAnswers {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  const items = Array.isArray(list) ? list : [];
  return CBI_ITEMS.map((_, i) => (isAnswer(items[i]) ? items[i] : null));
}

export function normaliseCheck(id: string, row: Record<string, unknown>): BurnoutCheck | null {
  if (!isDayKey(id)) return null;
  const answers = normaliseAnswers(row.answers);
  if (answeredCount(answers) === 0) return null;
  return { day: id, answers };
}

export function answeredCount(answers: CbiAnswers): number {
  return answers.filter((a) => a !== null).length;
}

/** The 0 to 100 score of one question, with the last one reversed. */
export function itemScore(item: CbiItem, answer: number): number {
  const score = ANSWER_SCORES[answer] ?? 0;
  return item === REVERSED_ITEM ? 100 - score : score;
}

/** The work burnout score, 0 to 100, or null with fewer than four answers. */
export function cbiScore(answers: CbiAnswers): number | null {
  let sum = 0;
  let count = 0;
  CBI_ITEMS.forEach((item, i) => {
    const answer = answers[i];
    if (answer === null || answer === undefined) return;
    sum += itemScore(item, answer);
    count += 1;
  });
  return count >= MIN_ANSWERED ? sum / count : null;
}

export function burnoutLevel(score: number): BurnoutLevel {
  if (score >= 100) return 'severe';
  if (score >= 75) return 'high';
  if (score >= HIGH_BURNOUT) return 'moderate';
  return 'low';
}

/** Checks with a score, oldest first. */
export function scoredChecks(checks: readonly BurnoutCheck[]): { day: DayKey; score: number }[] {
  return checks
    .flatMap((c) => {
      const score = cbiScore(c.answers);
      return score === null ? [] : [{ day: c.day, score }];
    })
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export interface CheckState {
  /** True when a check is due today. */
  due: boolean;
  /** The latest scored check, if any. */
  last: { day: DayKey; score: number } | null;
  /** The day the next check is due. */
  next: DayKey;
  /** How many scored checks there are. */
  count: number;
}

export function checkState(checks: readonly BurnoutCheck[], today: DayKey): CheckState {
  const scored = scoredChecks(checks).filter((c) => c.day <= today);
  const last = scored.at(-1) ?? null;
  if (!last) return { due: true, last: null, next: today, count: 0 };
  const next = addDays(last.day, CHECK_EVERY_DAYS);
  const due = daysBetween(today, next) <= CHECK_EARLY_DAYS && last.day !== today;
  return { due, last, next, count: scored.length };
}

/** The change since the check before, in score points, or null with fewer than two. */
export function scoreChange(checks: readonly BurnoutCheck[], today: DayKey): number | null {
  const scored = scoredChecks(checks).filter((c) => c.day <= today);
  if (scored.length < 2) return null;
  return scored[scored.length - 1]!.score - scored[scored.length - 2]!.score;
}

/** Days older than the newest CHECKS_KEEP checks, to prune. */
export function checksToPrune(checks: readonly BurnoutCheck[]): DayKey[] {
  const days = checks.map((c) => c.day).sort();
  return days.slice(0, Math.max(0, days.length - CHECKS_KEEP));
}

/** The daily one-tap: 0 not at all drained, up to 4 completely drained. */
export const DRAINED_LEVELS = 5;
export const DRAINED_KEEP_DAYS = 400;

export interface DrainedDay {
  day: DayKey;
  level: number;
}

export function isDrainedLevel(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < DRAINED_LEVELS;
}

export function normaliseDrained(id: string, row: Record<string, unknown>): DrainedDay | null {
  if (!isDayKey(id) || !isDrainedLevel(row.level)) return null;
  return { day: id, level: row.level };
}

/** The mean drained level over the last `days` days that have one, or null. */
export function recentDrained(days: readonly DrainedDay[], today: DayKey, span = 7): number | null {
  const from = addDays(today, -(span - 1));
  const recent = days.filter((d) => d.day >= from && d.day <= today);
  if (recent.length === 0) return null;
  return recent.reduce((sum, d) => sum + d.level, 0) / recent.length;
}
