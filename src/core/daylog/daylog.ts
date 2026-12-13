/**
 * The daily check-in: how you feel, how much energy you have, how long you
 * slept and one word for the day. It takes about ten seconds and stays on
 * the device. Later the patterns screen looks for what goes with better days.
 *
 * Every field is optional, and 0 (or an empty word) means "not logged".
 */
import { addDays, isDayKey, type DayKey } from '../dates';
import { coveredMinutes, type TimeSpan } from '../health/health';

export const SCALE_MAX = 5;
export const MAX_WORD_LENGTH = 32;
export const MIN_SLEEP_MINUTES = 60;
export const MAX_SLEEP_MINUTES = 16 * 60;
export const SLEEP_STEP_MINUTES = 30;
/** Where the sleep stepper starts when you first add sleep. */
export const DEFAULT_SLEEP_MINUTES = 7 * 60;
/** Average mood at or below this, over the last few logged days, and the pet stays close. */
export const LOW_MOOD = 2;

export interface DayLog {
  /** The day it is for, which is also its row id. */
  day: DayKey;
  /** 1 (very low) to 5 (very good), or 0. */
  mood: number;
  /** 1 (drained) to 5 (full of energy), or 0. */
  energy: number;
  /** Minutes slept the night before, or 0. */
  sleep: number;
  word: string;
}

export type DayLogField = 'mood' | 'energy' | 'sleep' | 'word';

function scale(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= SCALE_MAX ? value : 0;
}

/** Sleep in minutes, rounded to the stepper and kept in range; 0 when not logged. */
export function cleanSleep(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  const rounded = Math.round(value / SLEEP_STEP_MINUTES) * SLEEP_STEP_MINUTES;
  return Math.min(MAX_SLEEP_MINUTES, Math.max(MIN_SLEEP_MINUTES, rounded));
}

/** Trims and shortens the word of the day. */
export function cleanWord(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_WORD_LENGTH);
}

export function cleanField(field: DayLogField, value: unknown): number | string {
  if (field === 'word') return cleanWord(value);
  if (field === 'sleep') return cleanSleep(value);
  return scale(value);
}

export function isEmptyLog(log: Pick<DayLog, 'mood' | 'energy' | 'sleep' | 'word'>): boolean {
  return log.mood === 0 && log.energy === 0 && log.sleep === 0 && log.word === '';
}

/** Reads a stored row, or null when it can't be one or holds nothing. */
export function normaliseDayLog(day: unknown, value: Record<string, unknown>): DayLog | null {
  if (!isDayKey(day)) return null;
  const log: DayLog = {
    day,
    mood: scale(value.mood),
    energy: scale(value.energy),
    sleep: cleanSleep(value.sleep),
    word: cleanWord(value.word),
  };
  return isEmptyLog(log) ? null : log;
}

export interface WeekFeel {
  /** Days in the last 7, today included, with anything logged. */
  days: number;
  /** Averages over the days that have the value, or null with none. */
  mood: number | null;
  energy: number | null;
  sleep: number | null;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** The last seven days, today included, in plain averages. */
export function weekFeel(list: Iterable<DayLog>, today: DayKey): WeekFeel {
  const from = addDays(today, -6);
  const moods: number[] = [];
  const energies: number[] = [];
  const sleeps: number[] = [];
  let days = 0;
  for (const log of list) {
    if (log.day < from || log.day > today) continue;
    days += 1;
    if (log.mood > 0) moods.push(log.mood);
    if (log.energy > 0) energies.push(log.energy);
    if (log.sleep > 0) sleeps.push(log.sleep);
  }
  return { days, mood: average(moods), energy: average(energies), sleep: average(sleeps) };
}

/**
 * Whether the pet should stay close: the average of the last three logged
 * moods, within the last week, is low. An average, so one hard day on its own
 * after good ones doesn't change anything, and a good day lifts it again.
 */
export function needsCompany(list: Iterable<DayLog>, today: DayKey): boolean {
  const from = addDays(today, -6);
  const recent = [...list]
    .filter((log) => log.mood > 0 && log.day >= from && log.day <= today)
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .slice(0, 3);
  const avg = average(recent.map((log) => log.mood));
  return avg !== null && avg <= LOW_MOOD;
}

/** A stretch of sleep data from a health store. `asleep` is false for time in bed awake. */
export interface SleepSpan extends TimeSpan {
  asleep: boolean;
}

/** Hours, local time, that bound "last night" for a day: 18:00 the evening before to 14:00 on the day. */
export const NIGHT_FROM_HOUR = 18;
export const NIGHT_TO_HOUR = 14;

/** The local times, in milliseconds, between which sleep counts for `day`. */
export function nightWindow(day: DayKey): { from: number; to: number } {
  const local = (d: DayKey, hour: number) => {
    const [y, m, n] = d.split('-').map(Number);
    return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1, hour).getTime();
  };
  return { from: local(addDays(day, -1), NIGHT_FROM_HOUR), to: local(day, NIGHT_TO_HOUR) };
}

/**
 * Minutes slept the night before `day`. Overlapping data from a phone and a
 * watch counts once. When the store says which time was spent asleep, only
 * that counts; otherwise the whole time in bed does.
 */
export function nightSleep(spans: readonly SleepSpan[], day: DayKey): number {
  const { from, to } = nightWindow(day);
  const asleep = spans.filter((s) => s.asleep);
  const minutes = coveredMinutes(asleep.length > 0 ? asleep : spans, from, to);
  return minutes > 0 ? cleanSleep(minutes) : 0;
}
