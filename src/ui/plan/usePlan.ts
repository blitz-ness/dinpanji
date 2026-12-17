import { useMemo } from 'react';

import type { DayKey } from '@/core/dates';
import { bestFocusHour, blockFor, DEFAULT_BEST_HOUR } from '@/core/plan/plan';
import { blockDailyOne } from '@/store/actions';
import { useAppStore, useDailies, useFocusSessions, usePlanItems } from '@/store/hooks';

/** The hour deep work goes to: where focus has gone best lately, or 9:00. */
export function useBestHour(today: DayKey): { hour: number; learned: boolean } {
  const sessions = useFocusSessions();
  return useMemo(() => {
    const hour = bestFocusHour(sessions, today, (ms) => new Date(ms).getHours());
    return hour === null ? { hour: DEFAULT_BEST_HOUR, learned: false } : { hour, learned: true };
  }, [sessions, today]);
}

/** Where today's one thing could get its own block, and a way to make it. Null when there is nothing to offer. */
export function useOneBlock(today: DayKey): { start: number; make: () => void } | null {
  const store = useAppStore();
  const one = useDailies().find((d) => d.day === today);
  const items = usePlanItems();
  const { hour } = useBestHour(today);
  const now = new Date();
  const start = blockFor(one, items, hour, now.getHours() * 60 + now.getMinutes());
  return start === null ? null : { start, make: () => blockDailyOne(store, today, start, Date.now()) };
}
