import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { neededSources } from '@/core/health/health';
import { phoneUseSupported } from '@/phone/phoneUse';
import { useAppStore, useHabits, useToday } from '@/store/hooks';

import { registerHealthTask } from './background';
import { healthSupported } from './healthConnect';
import { RESYNC_MS, syncAll } from './sync';

/**
 * Reads the phone's health store (Health Connect or Apple Health) and usage
 * stats: when the app starts, each time it comes back to the front, every
 * half hour while it stays open, and when a habit is linked. It also asks the
 * phone to run the same read in the background. Renders nothing.
 */
export function HealthSync() {
  const store = useAppStore();
  const habits = useHabits();
  const today = useToday();
  const key = useMemo(() => neededSources(habits).join(','), [habits]);

  useEffect(() => {
    if (healthSupported || phoneUseSupported) void registerHealthTask();
  }, []);

  useEffect(() => {
    if (!healthSupported && !phoneUseSupported) return;
    let running = false;
    let cancelled = false;
    const sync = async () => {
      if (running || cancelled) return;
      running = true;
      try {
        await syncAll(store, today);
      } catch {
        // Nothing read this time; the next pass tries again.
      } finally {
        running = false;
      }
    };
    void sync();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, RESYNC_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [key, today, store]);

  return null;
}
