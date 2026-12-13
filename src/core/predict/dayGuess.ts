/**
 * The one-tap guess for the daily check-in: before you answer, the check-in
 * opens with how your energy and mood probably are today, learned from your
 * own past check-ins. You confirm it with a tap or change it, and every
 * answer teaches it more. It reads only signals the app already has (last
 * night's sleep against your need, yesterday's check-in and how yesterday's
 * habits went); watch and phone-use signals can join later as more features.
 * It stays quiet until it has proved better than simply guessing your usual.
 */
import { addDays, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { SCALE_MAX } from '../daylog/daylog';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import { isPlannedOn } from '../habits/schedule';
import type { Habit } from '../habits/types';

/** Check-ins needed before guessing. */
export const MIN_GUESS_DAYS = 14;
/** The latest check-ins held back to test the guess. */
export const GUESS_CHECK_DAYS = 7;

export type GuessField = 'energy' | 'mood';
export type GuessReason = 'shortSleep' | 'goodSleep' | 'lowYesterday' | 'goodYesterday' | 'habitsSlipped' | 'habitsKept';

export interface DayGuess {
  /** 1 to 5. */
  value: number;
  /** What moved the guess most away from your usual, if anything did. */
  reason: GuessReason | null;
}

export interface DayGuessInput {
  dayLogs: readonly DayLog[];
  habits: readonly Habit[];
  logs: Map<string, HabitLog>;
  /** Minutes of sleep needed. */
  sleepNeed: number;
  /** Last night's sleep in minutes if known before the check-in (for example from a watch), else 0. */
  sleepToday?: number;
  today: DayKey;
}

const N = 6;

interface Row {
  x: number[];
  y: number;
}

/** Share of yesterday's planned habits that were done, or null when none were planned. */
function keptShare(input: DayGuessInput, day: DayKey): number | null {
  let planned = 0;
  let done = 0;
  for (const h of input.habits) {
    if (h.archived || h.kind === 'avoid' || day < h.startDay || !isPlannedOn(h.schedule, day)) continue;
    const log = logFor(input.logs, h.id);
    if (log.rests.has(day)) continue;
    planned += 1;
    if (isDoneOn(h, log, day)) done += 1;
  }
  return planned ? done / planned : null;
}

/** sleep vs need (hours), sleep missing, yesterday's value (centred), yesterday missing, habits kept yesterday (centred), none planned. */
function features(input: DayGuessInput, byDay: Map<DayKey, DayLog>, day: DayKey, field: GuessField, sleep: number): number[] {
  const before = byDay.get(addDays(day, -1));
  const prev = before?.[field] ?? 0;
  const kept = keptShare(input, addDays(day, -1));
  return [
    sleep > 0 ? Math.max(-3, Math.min(2, (sleep - input.sleepNeed) / 60)) : 0,
    sleep > 0 ? 0 : 1,
    prev > 0 ? prev - 3 : 0,
    prev > 0 ? 0 : 1,
    kept === null ? 0 : kept - 0.5,
    kept === null ? 1 : 0,
  ];
}

function fit(rows: Row[]): { w: number[]; b: number } {
  const w = new Array<number>(N).fill(0);
  let b = rows.reduce((a, r) => a + r.y, 0) / rows.length;
  for (let iter = 0; iter < 400; iter++) {
    const g = new Array<number>(N).fill(0);
    let gb = 0;
    for (const r of rows) {
      let p = b;
      for (let j = 0; j < N; j++) p += w[j]! * r.x[j]!;
      const e = p - r.y;
      for (let j = 0; j < N; j++) g[j]! += e * r.x[j]!;
      gb += e;
    }
    for (let j = 0; j < N; j++) w[j] = w[j]! - 0.1 * (g[j]! / rows.length + 0.05 * w[j]!);
    b -= (0.1 * gb) / rows.length;
  }
  return { w, b };
}

function predict(m: { w: number[]; b: number }, x: number[]): number {
  let p = m.b;
  for (let j = 0; j < N; j++) p += m.w[j]! * x[j]!;
  return p;
}

function clampScale(v: number): number {
  return Math.min(SCALE_MAX, Math.max(1, Math.round(v)));
}

/** Today's guess for one field, or null while it can't yet beat guessing your usual. */
export function guessToday(input: DayGuessInput, field: GuessField): DayGuess | null {
  const byDay = new Map(input.dayLogs.map((l) => [l.day, l]));
  const rows: (Row & { day: DayKey })[] = input.dayLogs
    .filter((l) => l.day < input.today && l[field] > 0)
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map((l) => ({ day: l.day, y: l[field], x: features(input, byDay, l.day, field, l.sleep) }));
  if (rows.length < MIN_GUESS_DAYS) return null;
  const train = rows.slice(0, -GUESS_CHECK_DAYS);
  const check = rows.slice(-GUESS_CHECK_DAYS);
  const usual = train.reduce((a, r) => a + r.y, 0) / train.length;
  const tried = fit(train);
  const err = (f: (r: Row) => number) => check.reduce((a, r) => a + Math.abs(clampScale(f(r)) - r.y), 0);
  // It must beat simply guessing your usual on the days it hasn't seen.
  if (err((r) => predict(tried, r.x)) >= err(() => usual)) return null;
  const model = fit(rows);
  const sleep = input.sleepToday ?? byDay.get(input.today)?.sleep ?? 0;
  const x = features(input, byDay, input.today, field, sleep);
  const value = clampScale(predict(model, x));
  const pushes: [GuessReason, number][] = [
    [x[0]! < 0 ? 'shortSleep' : 'goodSleep', model.w[0]! * x[0]!],
    [x[2]! < 0 ? 'lowYesterday' : 'goodYesterday', model.w[2]! * x[2]!],
    [x[4]! < 0 ? 'habitsSlipped' : 'habitsKept', model.w[4]! * x[4]!],
  ];
  const top = pushes.filter(([, p]) => Math.abs(p) >= 0.3).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  return { value, reason: top ? top[0] : null };
}
