/**
 * Charge: one number from 0 to 100 for how ready the body looks today, read
 * from what the phone already has. Each part counts only when it was read,
 * and the score is the weighted mean of the parts that were. With none, there
 * is no Charge, and Today shows only the habits ring.
 *
 * - Sleep: last night against the person's need.
 * - Heart: HRV against its own 7-day baseline, and resting heart rate
 *   against its baseline (a higher pulse than usual lowers it).
 * - Movement: yesterday's steps, gently: some movement helps, and past the
 *   step goal it counts as full.
 * - Feel: the energy the person logged today, used when nothing from a
 *   watch is there to read.
 *
 * Low Charge is never a warning: Today offers the tiny versions first and
 * calls it a rest day.
 */
import { addDays, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import type { DayVitals } from '../health/vitals';
import { bodyState, type DaySignals } from '../signals/signals';

export type ChargePart = 'sleep' | 'heart' | 'move' | 'feel';

export const CHARGE_WEIGHTS: Record<ChargePart, number> = { sleep: 0.45, heart: 0.35, move: 0.2, feel: 0.3 };

/** Steps yesterday that count as a full movement part. */
export const STEP_GOAL = 7000;
/** At or above this, Charge reads as charged. */
export const CHARGE_HIGH = 70;
/** Below this, Charge reads as a rest day and Today offers tiny versions first. */
export const CHARGE_LOW = 40;

export interface ChargeInput {
  today: DayKey;
  dayLogs: readonly DayLog[];
  signals: readonly DaySignals[];
  vitals: readonly DayVitals[];
  /** Minutes of sleep the person needs. */
  sleepNeed: number;
  /** Parts the person said not to count, from "What counts today?". */
  skip?: readonly ChargePart[];
}

export interface Charge {
  /** 0 to 100. */
  score: number;
  level: 'high' | 'mid' | 'low';
  /** Each part that was read, from 0 to 1, in a fixed order. */
  parts: { part: ChargePart; value: number }[];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Sleep against need: a full night is 1, half the need or less is 0. */
export function sleepPart(minutes: number, need: number): number | null {
  if (minutes <= 0 || need <= 0) return null;
  return clamp((minutes / need - 0.5) / 0.5);
}

/** HRV at or above its baseline and resting heart rate at or below it read as 1. */
export function heartPart(hrvRatio: number | null, hrDelta: number | null): number | null {
  const parts: number[] = [];
  if (hrvRatio !== null) parts.push(clamp((hrvRatio - 0.7) / 0.3));
  if (hrDelta !== null) parts.push(clamp(1 - hrDelta / 8));
  if (parts.length === 0) return null;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

export function movePart(steps: number | undefined): number | null {
  if (!steps || steps <= 0) return null;
  return clamp(0.4 + (0.6 * steps) / STEP_GOAL);
}

export function feelPart(energy: number): number | null {
  if (energy <= 0) return null;
  return clamp((energy - 1) / 4);
}

export function chargeLevel(score: number): Charge['level'] {
  return score >= CHARGE_HIGH ? 'high' : score < CHARGE_LOW ? 'low' : 'mid';
}

export function charge(input: ChargeInput): Charge | null {
  const log = input.dayLogs.find((d) => d.day === input.today);
  const body = bodyState(input.signals, input.today);
  const yesterday = input.vitals.find((v) => v.day === addDays(input.today, -1));
  const read: Record<ChargePart, number | null> = {
    sleep: sleepPart(log?.sleep ?? 0, input.sleepNeed),
    heart: heartPart(body.hrvRatio, body.hrDelta),
    move: movePart(yesterday?.steps),
    feel: null,
  };
  // How the person feels fills in only where the watch has nothing to say.
  if (read.heart === null) read.feel = feelPart(log?.energy ?? 0);
  for (const p of input.skip ?? []) read[p] = null;
  const parts = (Object.keys(CHARGE_WEIGHTS) as ChargePart[])
    .filter((p) => read[p] !== null)
    .map((part) => ({ part, value: read[part] as number }));
  // Steps alone say too little to be a Charge.
  if (parts.length === 0 || (parts.length === 1 && parts[0]?.part === 'move')) return null;
  const weight = parts.reduce((a, p) => a + CHARGE_WEIGHTS[p.part], 0);
  const score = Math.round((100 * parts.reduce((a, p) => a + CHARGE_WEIGHTS[p.part] * p.value, 0)) / weight);
  return { score, level: chargeLevel(score), parts };
}

/** What the person can choose to count, in "What counts today?". */
export const COUNTS = ['sleep', 'steps', 'heart', 'calm', 'focus'] as const;
export type Count = (typeof COUNTS)[number];

/**
 * The saved choice, or null when the person has not chosen yet (then all
 * count). Unknown words are dropped, so an old or edited value never breaks.
 */
export function parseCounts(json: unknown): Count[] | null {
  if (typeof json !== 'string' || json === '') return null;
  try {
    const list: unknown = JSON.parse(json);
    if (!Array.isArray(list)) return null;
    return COUNTS.filter((c) => list.includes(c));
  } catch {
    return null;
  }
}

/** The Charge parts to leave out for a choice: sleep, heart and steps map to their parts. */
export function chargeSkip(counts: readonly Count[] | null): ChargePart[] {
  if (counts === null) return [];
  const skip: ChargePart[] = [];
  if (!counts.includes('sleep')) skip.push('sleep');
  if (!counts.includes('heart')) skip.push('heart');
  if (!counts.includes('steps')) skip.push('move');
  return skip;
}
