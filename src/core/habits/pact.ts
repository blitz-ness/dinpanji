/** A promise about one habit, made to a friend by message (Indistractable's pacts). The friend needs no app. */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';
import { isDoneOn, type HabitLog } from './log';
import type { Habit } from './types';

export const PACT_LENGTHS = [7, 14, 30] as const;
export const MAX_PACT_NAME = 40;
export const MAX_PACT_STAKE = 120;

export interface Pact {
  /** Who the promise was made to. */
  friend: string;
  from: DayKey;
  /** The last day it covers. */
  until: DayKey;
  /** What happens if it isn't kept, in the person's words. May be empty. */
  stake: string;
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function newPact(friend: string, stake: string, days: number, today: DayKey): Pact {
  return { friend: text(friend, MAX_PACT_NAME), stake: text(stake, MAX_PACT_STAKE), from: today, until: addDays(today, days - 1) };
}

/** A stored pact, or undefined when there is none or it can't be read. */
export function normalisePact(raw: unknown): Pact | undefined {
  const value = (raw ?? {}) as Partial<Record<keyof Pact, unknown>>;
  const friend = text(value.friend, MAX_PACT_NAME);
  if (!friend || !isDayKey(value.from) || !isDayKey(value.until) || value.until < value.from) return undefined;
  return { friend, from: value.from, until: value.until, stake: text(value.stake, MAX_PACT_STAKE) };
}

/** Days kept so far, and whether the time is up. The last day itself still counts. */
export function pactProgress(pact: Pact, habit: Habit, log: HabitLog, today: DayKey): { kept: number; left: number; over: boolean } {
  let kept = 0;
  for (const day of log.totals.keys()) if (day >= pact.from && day <= pact.until && isDoneOn(habit, log, day)) kept += 1;
  return { kept, left: Math.max(0, daysBetween(today, pact.until) + 1), over: today > pact.until };
}
