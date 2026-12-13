/**
 * Health Connect on Android and Apple Health on iPhone can fill in a habit
 * from what the phone already measures: steps for a count habit, exercise
 * minutes for a minutes habit. This file holds the pure rules; reading the
 * phone's health store lives in src/health.
 */
import { addDays, maxDay, type DayKey } from '../dates';
import type { CheckIn, Habit, HabitKind } from '../habits/types';

export const HEALTH_SOURCES = ['steps', 'exercise'] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];

/** The device name on check-ins filled in from the phone's health store, the same on every phone. */
export const HEALTH_DEVICE = 'health';
/** How many days, today included, are read each time. */
export const HEALTH_DAYS = 7;

/** Which kind of habit each source can fill in. */
export const HEALTH_KIND: Record<HealthSource, HabitKind> = { steps: 'count', exercise: 'minutes' };

export function isHealthSource(value: unknown): value is HealthSource {
  return (HEALTH_SOURCES as readonly unknown[]).includes(value);
}

/** The source a habit is linked to, or '' when the value doesn't fit the habit's kind. */
export function healthFor(kind: HabitKind, value: unknown): HealthSource | '' {
  return isHealthSource(value) && HEALTH_KIND[value] === kind ? value : '';
}

/** What the health store reported: a total per day for each source that was read. */
export type HealthReadings = Partial<Record<HealthSource, Map<DayKey, number>>>;

/** The days to read: the last week, today included, oldest first. */
export function healthDays(today: DayKey): DayKey[] {
  const out: DayKey[] = [];
  for (let i = HEALTH_DAYS - 1; i >= 0; i--) out.push(addDays(today, -i));
  return out;
}

/** The sources that linked, active habits need. */
export function neededSources(habits: Iterable<Habit>): HealthSource[] {
  const out = new Set<HealthSource>();
  for (const habit of habits) if (!habit.archived && habit.health) out.add(habit.health);
  return HEALTH_SOURCES.filter((s) => out.has(s));
}

export interface HealthWrite {
  habitId: string;
  day: DayKey;
  /** The new amount for the health check-in; 0 removes it. */
  amount: number;
}

export interface HealthWriteOptions {
  /**
   * Leave a row alone when the reading is 0. Apple Health doesn't tell an app
   * whether it may read, and a refusal reads as 0, so on iPhone a 0 must not
   * remove what another phone filled in.
   */
  keepOnZero?: boolean;
}

/**
 * The check-ins to write so each linked habit's health row matches what was
 * read. Days before the habit started, and sources that weren't read, are
 * left alone. Amounts are whole numbers.
 */
export function healthWrites(
  habits: Iterable<Habit>,
  readings: HealthReadings,
  checkIns: Iterable<CheckIn>,
  today: DayKey,
  options: HealthWriteOptions = {},
): HealthWrite[] {
  const current = new Map<string, number>();
  for (const c of checkIns) if (c.device === HEALTH_DEVICE) current.set(`${c.habitId}|${c.day}`, c.amount);
  const days = healthDays(today);
  const out: HealthWrite[] = [];
  for (const habit of habits) {
    if (habit.archived || !habit.health) continue;
    const reading = readings[habit.health];
    if (!reading) continue;
    const first = maxDay(days[0] ?? today, habit.startDay);
    for (const day of days) {
      if (day < first) continue;
      const amount = Math.max(0, Math.round(reading.get(day) ?? 0));
      if (amount === 0 && options.keepOnZero) continue;
      if ((current.get(`${habit.id}|${day}`) ?? 0) !== amount) out.push({ habitId: habit.id, day, amount });
    }
  }
  return out;
}

/** A stretch of time, in milliseconds since 1970. */
export interface TimeSpan {
  start: number;
  end: number;
}

/**
 * Whole minutes inside [from, to) covered by at least one span. Workouts that
 * overlap, such as one walk recorded by two apps, count once.
 */
export function coveredMinutes(spans: Iterable<TimeSpan>, from: number, to: number): number {
  const clipped: TimeSpan[] = [];
  for (const s of spans) {
    const start = Math.max(s.start, from);
    const end = Math.min(s.end, to);
    if (end > start) clipped.push({ start, end });
  }
  clipped.sort((a, b) => a.start - b.start);
  let total = 0;
  let open: TimeSpan | null = null;
  for (const s of clipped) {
    if (open && s.start <= open.end) {
      open.end = Math.max(open.end, s.end);
    } else {
      if (open) total += open.end - open.start;
      open = { ...s };
    }
  }
  if (open) total += open.end - open.start;
  return Math.round(total / 60_000);
}
