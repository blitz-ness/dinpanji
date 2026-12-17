import type { DayKey } from '../dates';
import type { HealthSource } from '../health/health';
import type { Pact } from './pact';

/** When in the day a habit belongs on the Today screen. */
export const TIMES_OF_DAY = ['morning', 'afternoon', 'evening', 'anytime'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/**
 * How a habit is checked in.
 * - `check`: done or not done.
 * - `count`: reach a number, such as 8 glasses of water.
 * - `minutes`: reach a duration, such as 20 minutes of reading.
 * - `avoid`: a habit to break, such as "no sugar"; a check-in means "I held back today".
 */
export const HABIT_KINDS = ['check', 'count', 'minutes', 'avoid'] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];

/**
 * When a habit is expected.
 * - `daily`: every day.
 * - `weekdays`: chosen days of the week (0 = Sunday ... 6 = Saturday).
 * - `perWeek`: any days, `times` per week.
 * - `perMonth`: any days, `times` per month.
 * - `everyNDays`: once in every `days` days.
 */
export type Schedule =
  | { type: 'daily' }
  | { type: 'weekdays'; days: number[] }
  | { type: 'perWeek'; times: number }
  | { type: 'perMonth'; times: number }
  | { type: 'everyNDays'; days: number };

/** A reminder time in the device's local time, "HH:MM" on a 24-hour clock. */
export type ReminderTime = string;

export interface Habit {
  id: string;
  name: string;
  /** One emoji shown beside the name. */
  emoji: string;
  /** Who this habit helps you become: "a reader" (Atomic Habits, identity votes). */
  identity: string;
  /** The cue: "after I pour my morning tea" (implementation intention, habit stacking). */
  cue: string;
  /** Where it happens. */
  place: string;
  /** The two-minute version; doing it counts as a full check-in. */
  tiny: string;
  /** Why it matters to you. */
  reason: string;
  /**
   * The steps of a routine, ticked off in order each day, such as Deep Work's
   * shutdown ritual. Empty for an ordinary habit.
   */
  steps: string[];
  /** Filled in from Health Connect on Android: steps for a count habit, exercise minutes for a minutes habit. */
  health: HealthSource | '';
  timeOfDay: TimeOfDay;
  kind: HabitKind;
  /** Amount to reach in a day for `count` and `minutes`; 1 for `check` and `avoid`. */
  target: number;
  /** Unit label for `count`, such as "glasses". Empty for other kinds. */
  unit: string;
  schedule: Schedule;
  reminders: ReminderTime[];
  /** The first day the habit is tracked. */
  startDay: DayKey;
  archived: boolean;
  /** Position within its time of day, lowest first. */
  order: number;
  /** For a habit to break: the habit to do instead when the urge comes (The Power of Habit). */
  insteadId?: string;
  /** A promise about this habit made to a friend. */
  pact?: Pact;
}

/** One device's check-ins for one habit on one day. Totals add up across devices. */
export interface CheckIn {
  habitId: string;
  day: DayKey;
  device: string;
  amount: number;
  /** True when the tiny version was done; counts as complete. */
  tiny: boolean;
  /** When this device last changed the check-in, in milliseconds since 1970. */
  at: number;
}

/** A planned rest day for a habit: it never counts as a miss. */
export interface RestDay {
  habitId: string;
  day: DayKey;
}
