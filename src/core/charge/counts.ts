/**
 * "What counts today?": what the person chose to count, kept as a JSON list.
 * No imports beyond types, so Today can read it without loading the Charge
 * code in its first load. See ADR 54.
 */
import type { ChargePart } from './charge';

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
