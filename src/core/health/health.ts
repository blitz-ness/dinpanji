/**
 * Health Connect on Android can fill in a habit from what the phone already
 * measures: steps for a count habit, exercise minutes for a minutes habit.
 * This file holds the pure rules; reading Health Connect lives in
 * src/health.
 */
import { addDays, maxDay, type DayKey } from '../dates';
import type { CheckIn, Habit, HabitKind } from '../habits/types';

export const HEALTH_SOURCES = ['steps', 'exercise'] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];

/** The device name on check-ins written from Health Connect, the same on every phone. */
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

/** What Health Connect reported: a total per day for each source that was read. */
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
  /** The new amount for the Health Connect check-in; 0 removes it. */
  amount: number;
}

/**
 * The check-ins to write so each linked habit's Health Connect row matches
 * what was read. Days before the habit started, and sources that weren't
 * read, are left alone. Amounts are whole numbers.
 */
export function healthWrites(habits: Iterable<Habit>, readings: HealthReadings, checkIns: Iterable<CheckIn>, today: DayKey): HealthWrite[] {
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
      if ((current.get(`${habit.id}|${day}`) ?? 0) !== amount) out.push({ habitId: habit.id, day, amount });
    }
  }
  return out;
}
