import { useMemo } from 'react';

import type { DayKey } from '@/core/dates';
import { bestFocusHour, DEFAULT_BEST_HOUR } from '@/core/plan/plan';
import { useFocusSessions } from '@/store/hooks';

/** The hour deep work goes to: where focus has gone best lately, or 9:00. */
export function useBestHour(today: DayKey): { hour: number; learned: boolean } {
  const sessions = useFocusSessions();
  return useMemo(() => {
    const hour = bestFocusHour(sessions, today, (ms) => new Date(ms).getHours());
    return hour === null ? { hour: DEFAULT_BEST_HOUR, learned: false } : { hour, learned: true };
  }, [sessions, today]);
}
