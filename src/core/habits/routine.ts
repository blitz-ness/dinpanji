/**
 * Routines: habits with a few steps, ticked off each day. A day's ticks stay
 * on the device that made them; finishing the last step checks the habit in,
 * and that check-in syncs like any other.
 */
import { MAX_STEPS } from './habit';

/** Reads saved ticks, keeping only valid step numbers below `count`. */
export function normaliseTicks(value: unknown, count: number): number[] {
  if (!Array.isArray(value)) return [];
  const ticks = value.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < Math.min(count, MAX_STEPS));
  return [...new Set(ticks)].sort((a, b) => a - b);
}

export function toggleTick(ticks: number[], index: number): number[] {
  return ticks.includes(index) ? ticks.filter((i) => i !== index) : [...ticks, index].sort((a, b) => a - b);
}

/** True once every step is ticked. A habit with no steps is never complete this way. */
export function allTicked(ticks: number[], count: number): boolean {
  return count > 0 && normaliseTicks(ticks, count).length === count;
}

/** Tidies steps typed in the habit form: trimmed, blanks dropped, at most MAX_STEPS. */
export function cleanSteps(steps: string[]): string[] {
  return steps
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, MAX_STEPS);
}
