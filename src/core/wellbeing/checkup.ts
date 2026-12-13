/**
 * A health check-up from what the person already logs, set against common
 * guidelines: WHO's 150 minutes of movement and two strength days a week
 * (60 minutes a day and three strength days under 18), WHO's 400 g of fruit
 * and vegetables a day, EFSA's 2 to 2.5 litres of water a day (most of it
 * from drinks), sleep against the person's own need, morning daylight and a
 * screen-free last hour. Each check says good, a gap, or that the app can't
 * tell yet, and points to the starter pack that closes the gap. It is a
 * guide from the person's own logs, not medical advice, and never counts
 * calories or sets a weight goal.
 */
import { weekMix, type Move } from '../body/body';
import { addDays, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { DEBT_TARGET_MINUTES, sleepDebt } from '../daylog/sleepDebt';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import type { Habit } from '../habits/types';
import { weekKept, type AttentionDay } from '../attention/attention';
import type { DaySignals } from '../signals/signals';

/** A night with less phone use than this after 11 PM counts as calm. */
export const CALM_NIGHT_MINUTES = 15;

export const CHECK_IDS = ['move', 'strength', 'sleep', 'plants', 'water', 'daylight', 'screens'] as const;
export type CheckId = (typeof CHECK_IDS)[number];
export type CheckStatus = 'good' | 'gap' | 'unknown';

/** What closes a gap: a starter pack, or an area to turn on. */
export type CheckFix = { pack: 'body' | 'food' | 'sleep' | 'phone' } | { area: 'body' | 'dayLog' };

export interface Check {
  id: CheckId;
  status: CheckStatus;
  /** What the week came to, in the check's own unit (minutes, days, hours of debt in minutes). */
  value: number;
  /** The guideline in the same unit, or 0 where there is none. */
  goal: number;
  fix: CheckFix | null;
}

export interface CheckupInput {
  /** Age in years, or null when no year of birth is given. */
  age: number | null;
  habits: readonly Habit[];
  logs: Map<string, HabitLog>;
  moves: readonly Move[];
  bodyOn: boolean;
  dayLogs: readonly DayLog[];
  dayLogOn: boolean;
  attention: readonly AttentionDay[];
  attentionOn: boolean;
  /** The person's sleep need in minutes. */
  sleepNeed: number;
  /** Watch and phone signals, when read; late-night screen time settles the screens check. */
  signals?: readonly DaySignals[];
  today: DayKey;
}

export const ADULT_MOVE_MINUTES = 150;
export const YOUNG_MOVE_MINUTES = 7 * 60;
export const ADULT_STRENGTH_DAYS = 2;
export const YOUNG_STRENGTH_DAYS = 3;
/** Days out of seven a daily habit should be done to count as good. */
export const GOOD_DAYS = 5;
/** Daylight and a screen-free last hour help on most days, not necessarily every one. */
export const MOST_DAYS = 4;

/** Habits recognised by their emoji, since packs, food habits and people's own habits all pick these. */
const MOVE_EMOJI = new Set(['🚶', '🏃', '🚴', '🏊', '⚽', '🏸', '🏏', '🧗', '💃', '🥾']);
const PLANT_EMOJI = new Set(['🥦', '🍎', '🥗', '🥕', '🍌', '🍊', '🥬', '🍇']);
const WATER_EMOJI = new Set(['💧', '🚰']);
const DAYLIGHT_EMOJI = new Set(['☀️', '🌳', '🌤️', '🌞']);
const SCREENS_EMOJI = new Set(['📵', '🛏️']);

function matching(habits: readonly Habit[], emoji: Set<string>): Habit[] {
  return habits.filter((h) => !h.archived && emoji.has(h.emoji));
}

function lastWeek(today: DayKey): DayKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, -i));
}

/** Days in the last seven when any of the habits was done. */
function doneDays(habits: readonly Habit[], logs: Map<string, HabitLog>, today: DayKey): number {
  return lastWeek(today).filter((day) => habits.some((h) => isDoneOn(h, logFor(logs, h.id), day))).length;
}

/** A check that rests on habits: unknown until there is one, then good on enough days. */
function habitCheck(id: CheckId, habits: readonly Habit[], input: CheckupInput, goal: number, fix: CheckFix): Check {
  if (habits.length === 0) return { id, status: 'unknown', value: 0, goal, fix };
  const value = doneDays(habits, input.logs, input.today);
  return { id, status: value >= goal ? 'good' : 'gap', value, goal, fix: value >= goal ? null : fix };
}

export function checkup(input: CheckupInput): Check[] {
  const { today, habits, logs } = input;
  const young = input.age !== null && input.age < 18;
  const mix = weekMix([...input.moves], today);
  const days = new Set(lastWeek(today));

  // Movement: logged moves plus minutes habits that are plainly movement, like a daily walk.
  const moveHabits = matching(habits, MOVE_EMOJI).filter((h) => h.kind === 'minutes');
  let habitMinutes = 0;
  for (const h of moveHabits) {
    for (const [day, total] of logFor(logs, h.id).totals) if (days.has(day)) habitMinutes += total.amount;
  }
  const moveGoal = young ? YOUNG_MOVE_MINUTES : ADULT_MOVE_MINUTES;
  const moveValue = mix.endurance + habitMinutes;
  const moveKnown = input.bodyOn || moveHabits.length > 0 || moveValue > 0;
  const move: Check = moveKnown
    ? {
        id: 'move',
        status: moveValue >= moveGoal ? 'good' : 'gap',
        value: moveValue,
        goal: moveGoal,
        fix: moveValue >= moveGoal ? null : { pack: 'body' },
      }
    : { id: 'move', status: 'unknown', value: 0, goal: moveGoal, fix: { pack: 'body' } };

  const strengthGoal = young ? YOUNG_STRENGTH_DAYS : ADULT_STRENGTH_DAYS;
  const strengthKnown = input.bodyOn || mix.strength > 0;
  const strengthGood = mix.strength >= strengthGoal;
  const strength: Check = {
    id: 'strength',
    status: !strengthKnown ? 'unknown' : strengthGood ? 'good' : 'gap',
    value: mix.strength,
    goal: strengthGoal,
    fix: strengthGood ? null : { area: 'body' },
  };

  // Sleep: the debt over two weeks against the person's need.
  const debt = sleepDebt(input.dayLogs, today, input.sleepNeed);
  const sleep: Check = debt
    ? {
        id: 'sleep',
        status: debt.minutes <= DEBT_TARGET_MINUTES ? 'good' : 'gap',
        value: debt.minutes,
        goal: DEBT_TARGET_MINUTES,
        fix: debt.minutes <= DEBT_TARGET_MINUTES ? null : { pack: 'sleep' },
      }
    : { id: 'sleep', status: 'unknown', value: 0, goal: DEBT_TARGET_MINUTES, fix: input.dayLogOn ? null : { area: 'dayLog' } };

  const plants = habitCheck('plants', matching(habits, PLANT_EMOJI), input, GOOD_DAYS, { pack: 'food' });
  const water = habitCheck('water', matching(habits, WATER_EMOJI), input, GOOD_DAYS, { pack: 'food' });
  const daylight = habitCheck('daylight', matching(habits, DAYLIGHT_EMOJI), input, MOST_DAYS, { pack: 'sleep' });

  // A screen-free last hour: a habit for it, or phone intentions kept on the attention screen.
  let screens = habitCheck('screens', matching(habits, SCREENS_EMOJI), input, MOST_DAYS, { pack: 'phone' });
  if (input.attentionOn) {
    const { kept } = weekKept(input.attention, today);
    if (kept > screens.value) {
      screens = {
        id: 'screens',
        status: kept >= MOST_DAYS ? 'good' : 'gap',
        value: kept,
        goal: MOST_DAYS,
        fix: kept >= MOST_DAYS ? null : { pack: 'phone' },
      };
    }
  }

  // Measured late-night use, once most of the week is read, is better evidence than a habit.
  const nights = (input.signals ?? []).filter((x) => x.day > addDays(today, -7) && x.day <= today && x.late >= 0);
  if (nights.length >= GOOD_DAYS) {
    const calm = nights.filter((x) => x.late < CALM_NIGHT_MINUTES).length;
    screens = {
      id: 'screens',
      status: calm >= MOST_DAYS ? 'good' : 'gap',
      value: calm,
      goal: MOST_DAYS,
      fix: calm >= MOST_DAYS ? null : { pack: 'phone' },
    };
  }

  return [move, strength, sleep, plants, water, daylight, screens];
}

/** Body mass index to one decimal, or null when height or weight is missing. */
export function bmi(heightCm: number, weightKg: number): number | null {
  if (!(heightCm > 0) || !(weightKg > 0)) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export const HEIGHT_LIMITS = { min: 100, max: 230 } as const;
export const WEIGHT_LIMITS = { min: 25, max: 250 } as const;

export interface BodySize {
  /** Centimetres, or 0 when not given. */
  height: number;
  /** Kilograms, or 0 when not given. */
  weight: number;
}

function clean(value: unknown, limits: { min: number; max: number }): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const v = Math.round(value);
  return v >= limits.min && v <= limits.max ? v : 0;
}

export function normaliseBodySize(value: unknown): BodySize {
  const v = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return { height: clean(v.height, HEIGHT_LIMITS), weight: clean(v.weight, WEIGHT_LIMITS) };
}

export function parseBodySize(text: unknown): BodySize {
  if (typeof text !== 'string' || text === '') return { height: 0, weight: 0 };
  try {
    return normaliseBodySize(JSON.parse(text));
  } catch {
    return { height: 0, weight: 0 };
  }
}
