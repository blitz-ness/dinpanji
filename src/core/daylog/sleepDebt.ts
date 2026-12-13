/**
 * Sleep debt (Why We Sleep; the Rise sleep app): the sleep owed, as the gap
 * between what you need and what you got over the last 14 nights, with
 * recent nights weighing more (last night is about 15% of the total). Long
 * nights pay some back, the total never goes below zero, and nights not
 * logged count for nothing either way. Under five hours is a good range:
 * zero is rarely realistic, and chasing it only adds worry.
 */
import { addDays, daysBetween, type DayKey } from '../dates';
import type { DayLog } from './daylog';

export const DEBT_NIGHTS = 14;
/** How much each night back counts compared with the one after it. */
export const DEBT_DECAY = 0.87;
/** Nights logged before the debt is worth showing. */
export const MIN_DEBT_NIGHTS = 3;
/** Under this much debt is a good range. */
export const DEBT_TARGET_MINUTES = 5 * 60;
/** From this much debt a shorter focus block is suggested. */
export const DEBT_HEAVY_MINUTES = 7 * 60;

/** Weights for the 14 nights, newest first, adding up to 14 so a steady shortfall reads as 14 times one night's. */
const WEIGHTS = (() => {
  const raw = Array.from({ length: DEBT_NIGHTS }, (_, i) => DEBT_DECAY ** i);
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => (w * DEBT_NIGHTS) / sum);
})();

export interface SleepDebt {
  minutes: number;
  nights: number;
}

/** The debt over the 14 nights logged up to and including `today`. Null when too few nights are logged. */
export function sleepDebt(logs: readonly DayLog[], today: DayKey, need: number): SleepDebt | null {
  const from = addDays(today, -(DEBT_NIGHTS - 1));
  const nights = logs.filter((l) => l.sleep > 0 && l.day >= from && l.day <= today);
  if (nights.length < MIN_DEBT_NIGHTS) return null;
  let debt = 0;
  for (const night of nights) debt += (need - night.sleep) * WEIGHTS[daysBetween(night.day, today)]!;
  return { minutes: Math.max(0, Math.round(debt / 15) * 15), nights: nights.length };
}

/** Whether a nap still helps: in the early afternoon dip, not so late that it pushes bedtime back. */
export function napStillHelps(hour: number): boolean {
  return hour >= 12 && hour < 16;
}

/**
 * A starting sleep need by age, from the usual sleep-medicine guidance:
 * 8 to 10 hours for teenagers, 7 to 9 for adults, 7 to 8 from 65. The
 * middle of each range, or 8 hours when the age isn't known.
 */
export function needForAge(age: number | null): number {
  if (age === null || age < 14) return 480;
  if (age < 18) return 540;
  if (age >= 65) return 450;
  return 480;
}
