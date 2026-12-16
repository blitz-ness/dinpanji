import type { Charge } from '@/core/charge/charge';

import type { Sky } from '../tokens';

/** The sky over the planet: by the hour, and a soft one on a low-Charge day. */
export function skyFor(hour: number, level: Charge['level'] | null): Sky {
  if (hour >= 21 || hour < 5) return 'night';
  if (level === 'low') return 'rest';
  if (hour < 11) return 'dawn';
  if (hour < 17) return 'day';
  return 'dusk';
}
