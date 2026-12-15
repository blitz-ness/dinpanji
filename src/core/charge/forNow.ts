/**
 * Which For now suggestion fits the hour and the Charge, if any. Today shows
 * at most one, and the person can close it for the day. See ADR 54.
 */
import type { Charge } from './charge';
import type { Count } from './counts';

export type ForNowKind = 'windDown' | 'rest' | 'focus';

export function forNowKind(hour: number, level: Charge['level'] | null, counts: readonly Count[] | null): ForNowKind | null {
  const counted = (c: Count) => counts === null || counts.includes(c);
  if ((hour >= 21 || hour < 5) && counted('calm')) return 'windDown';
  if (level === 'low') return 'rest';
  if (hour >= 5 && hour < 11 && level === 'high' && counted('focus')) return 'focus';
  return null;
}
