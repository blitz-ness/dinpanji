import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { HEALTH_SOURCES, healthDays, healthWrites, neededSources } from '@/core/health/health';
import { applyHealthWrites } from '@/store/actions';
import { useAppStore, useCheckIns, useHabits, useToday } from '@/store/hooks';

import { grantedHealth, healthKeepOnZero, healthSupported, readHealth } from './healthConnect';

/**
 * Fills in habits linked to the phone's health store (Health Connect or Apple Health): when the app starts, each time
 * it comes back to the front, and when a habit is linked. Renders nothing.
 */
export function HealthSync() {
  const store = useAppStore();
  const habits = useHabits();
  const checkIns = useCheckIns();
  const today = useToday();
  const sources = useMemo(() => neededSources(habits), [habits]);
  const key = sources.join(',');
  // The latest data, read when a sync runs rather than re-running on every check-in.
  const latest = useRef({ habits, checkIns });
  useEffect(() => {
    latest.current = { habits, checkIns };
  }, [habits, checkIns]);

  useEffect(() => {
    if (!healthSupported || !key) return;
    let running = false;
    let cancelled = false;
    const sync = async () => {
      if (running) return;
      running = true;
      try {
        const granted = await grantedHealth();
        const wanted = HEALTH_SOURCES.filter((s) => key.split(',').includes(s) && granted.includes(s));
        if (wanted.length === 0 || cancelled) return;
        const readings = await readHealth(wanted, healthDays(today));
        if (cancelled) return;
        const writes = healthWrites(latest.current.habits, readings, latest.current.checkIns, today, { keepOnZero: healthKeepOnZero });
        applyHealthWrites(store, writes, Date.now());
      } finally {
        running = false;
      }
    };
    void sync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [key, today, store]);

  return null;
}
