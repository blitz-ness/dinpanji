/**
 * A short profile of the person, from five questions on first open: when the
 * day starts and ends, when they work best, what most days hold, what they
 * want help with and how fast to go. It stays on their devices and in their
 * encrypted sync, and only shapes defaults: which starter packs come first,
 * which areas are on, how many habits at once and when reminders fire.
 */
import { isDayKey, type DayKey } from '../dates';

import { cleanSleepNeed, DEFAULT_SLEEP_NEED } from './sleepNeed';

export { cleanSleepNeed, SLEEP_NEED_MAX, SLEEP_NEED_MIN, SLEEP_NEED_STEP } from './sleepNeed';

export const GOALS = ['focus', 'health', 'calm', 'sleep', 'learn', 'money', 'people', 'quit'] as const;
export type Goal = (typeof GOALS)[number];
export const MAX_GOALS = 3;

export const DAY_TYPES = ['study', 'work', 'home', 'mixed'] as const;
export type DayType = (typeof DAY_TYPES)[number];

export const BEST_TIMES = ['morning', 'afternoon', 'evening'] as const;
export type BestTime = (typeof BEST_TIMES)[number];

export const PACES = ['gentle', 'steady'] as const;
export type Pace = (typeof PACES)[number];

export interface Persona {
  wake: string;
  sleep: string;
  best: BestTime;
  day: DayType;
  goals: Goal[];
  pace: Pace;
  /** Minutes of sleep the person says they need: the starting point. */
  sleepNeed: number;
  /** The need learned from their nights, or 0 before there is enough to go on. */
  needLearned: number;
  /** The day the answers were last saved. */
  setOn: DayKey | '';
  /** Move reminders to match when habits actually get done. */
  autoTimes: boolean;
  /** Things the app noticed that the person said aren't right, by insight id. */
  ignored: string[];
  /** Habits whose reminder the person put back, so it isn't moved again. */
  pinned: string[];
  /** The last day the app looked at what changed. */
  learnedOn: DayKey | '';
  /** Recent reminder moves, newest first, so they can be undone. */
  moves: ReminderMove[];
}

export interface ReminderMove {
  habitId: string;
  /** The reminder before the move, or '' when there was none. */
  from: string;
  to: string;
  day: DayKey;
}

export const MAX_MOVES = 10;
export const MAX_IGNORED = 50;

export const DEFAULT_PERSONA: Persona = {
  wake: '06:30',
  sleep: '23:00',
  best: 'morning',
  day: 'work',
  goals: [],
  pace: 'gentle',
  sleepNeed: 480,
  needLearned: 0,
  setOn: '',
  autoTimes: true,
  ignored: [],
  pinned: [],
  learnedOn: '',
  moves: [],
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function pick<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Reads a saved profile, filling anything missing or wrong with the default. Null when nothing usable was saved. */
export function normalisePersona(value: unknown): Persona | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const goals = Array.isArray(v.goals)
    ? [...new Set(v.goals.filter((g): g is Goal => typeof g === 'string' && (GOALS as readonly string[]).includes(g)))].slice(0, MAX_GOALS)
    : [];
  return {
    wake: typeof v.wake === 'string' && TIME.test(v.wake) ? v.wake : DEFAULT_PERSONA.wake,
    sleep: typeof v.sleep === 'string' && TIME.test(v.sleep) ? v.sleep : DEFAULT_PERSONA.sleep,
    best: pick(BEST_TIMES, v.best, DEFAULT_PERSONA.best),
    day: pick(DAY_TYPES, v.day, DEFAULT_PERSONA.day),
    goals,
    pace: pick(PACES, v.pace, DEFAULT_PERSONA.pace),
    sleepNeed: cleanSleepNeed(v.sleepNeed),
    needLearned: v.needLearned === 0 || v.needLearned === undefined ? 0 : cleanSleepNeed(v.needLearned),
    setOn: isDayKey(v.setOn) ? v.setOn : '',
    autoTimes: v.autoTimes !== false,
    ignored: strings(v.ignored, MAX_IGNORED),
    pinned: strings(v.pinned, MAX_IGNORED),
    learnedOn: isDayKey(v.learnedOn) ? v.learnedOn : '',
    moves: Array.isArray(v.moves)
      ? v.moves
          .filter(
            (m): m is ReminderMove =>
              typeof m === 'object' &&
              m !== null &&
              typeof (m as ReminderMove).habitId === 'string' &&
              ((m as ReminderMove).from === '' || TIME.test(String((m as ReminderMove).from))) &&
              TIME.test(String((m as ReminderMove).to)) &&
              isDayKey((m as ReminderMove).day),
          )
          .map((m) => ({ habitId: m.habitId, from: m.from, to: m.to, day: m.day }))
          .slice(0, MAX_MOVES)
      : [],
  };
}

/** The need to count sleep debt against: what the nights showed, or else what the person said. */
export function sleepNeedOf(p: Persona | null): number {
  if (!p) return DEFAULT_SLEEP_NEED;
  return p.needLearned > 0 ? p.needLearned : p.sleepNeed;
}

function strings(value: unknown, max: number): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64))].slice(0, max)
    : [];
}

export function parsePersona(text: unknown): Persona | null {
  if (typeof text !== 'string' || text === '') return null;
  try {
    return normalisePersona(JSON.parse(text));
  } catch {
    return null;
  }
}
