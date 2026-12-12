import { addDays, daysBetween, daysInMonth, startOfMonth, startOfWeek, weekday, type DayKey } from '../dates';
import type { Schedule } from './types';

/** True when the schedule names fixed days, so other days are simply not due. */
export function hasFixedDays(schedule: Schedule): boolean {
  return schedule.type === 'daily' || schedule.type === 'weekdays';
}

/**
 * Whether the habit is planned for this exact day. Flexible schedules
 * (per week, per month, every N days) may be done on any day, so every day
 * counts as a possible day for them.
 */
export function isPlannedOn(schedule: Schedule, day: DayKey): boolean {
  switch (schedule.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return schedule.days.includes(weekday(day));
    case 'perWeek':
    case 'perMonth':
    case 'everyNDays':
      return true;
  }
}

/**
 * The rolling window, in days, over which a flexible schedule is judged, and
 * how many completed days it needs in that window. Fixed schedules use a
 * window of one day.
 */
export function rollingWindow(schedule: Schedule): { days: number; needed: number } {
  switch (schedule.type) {
    case 'daily':
    case 'weekdays':
      return { days: 1, needed: 1 };
    case 'perWeek':
      return { days: 7, needed: Math.min(7, Math.max(1, schedule.times)) };
    case 'perMonth':
      return { days: 30, needed: Math.min(30, Math.max(1, schedule.times)) };
    case 'everyNDays':
      return { days: Math.max(1, schedule.days), needed: 1 };
  }
}

/** The calendar period shown to the user for a flexible schedule ("2 of 3 this week"). */
export interface Period {
  start: DayKey;
  /** Last day of the period, included. */
  end: DayKey;
  needed: number;
}

export function periodFor(schedule: Schedule, day: DayKey, weekStart: number, startDay: DayKey): Period | null {
  switch (schedule.type) {
    case 'daily':
    case 'weekdays':
      return null;
    case 'perWeek': {
      const start = startOfWeek(day, weekStart);
      return { start, end: addDays(start, 6), needed: rollingWindow(schedule).needed };
    }
    case 'perMonth': {
      const start = startOfMonth(day);
      return { start, end: addDays(start, daysInMonth(day) - 1), needed: rollingWindow(schedule).needed };
    }
    case 'everyNDays': {
      const n = Math.max(1, schedule.days);
      const since = Math.max(0, daysBetween(startDay, day));
      const start = addDays(startDay, since - (since % n));
      return { start, end: addDays(start, n - 1), needed: 1 };
    }
  }
}

/** Sensible bounds so a stored schedule can always be used safely. */
export function normaliseSchedule(value: unknown): Schedule {
  if (typeof value === 'object' && value !== null && 'type' in value) {
    const v = value as Record<string, unknown>;
    const int = (x: unknown, min: number, max: number, fallback: number) =>
      typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : fallback;
    switch (v.type) {
      case 'daily':
        return { type: 'daily' };
      case 'weekdays': {
        const days = Array.isArray(v.days)
          ? [...new Set(v.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
          : [];
        return days.length > 0 ? { type: 'weekdays', days } : { type: 'daily' };
      }
      case 'perWeek':
        return { type: 'perWeek', times: int(v.times, 1, 7, 3) };
      case 'perMonth':
        return { type: 'perMonth', times: int(v.times, 1, 30, 10) };
      case 'everyNDays':
        return { type: 'everyNDays', days: int(v.days, 2, 365, 2) };
    }
  }
  return { type: 'daily' };
}
