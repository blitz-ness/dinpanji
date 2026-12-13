import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { HEALTH_SOURCES, healthDays, healthWrites, neededSources } from '@/core/health/health';
import type { SignalField } from '@/core/signals/signals';
import { phoneUseGranted, phoneUseSupported, readPhoneUse } from '@/phone/phoneUse';
import { applyHealthWrites } from '@/store/actions';
import { setSignals } from '@/store/signals';
import { useAppStore, useCheckIns, useHabits, useToday } from '@/store/hooks';

import { bodySignalsGranted, grantedHealth, healthKeepOnZero, healthSupported, readBodySignals, readHealth } from './healthConnect';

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

  return <SignalSync />;
}

/** How many days back the watch and phone signals are read each time. */
const SIGNAL_DAYS = 7;

/**
 * Reads heart rate, HRV and sleep stages (when Health Connect access is given) and screen time (when usage access is
 * given) for the last week, when the app starts and each time it comes back to the front. Renders nothing.
 */
function SignalSync() {
  const store = useAppStore();
  const today = useToday();
  useEffect(() => {
    if (!healthSupported && !phoneUseSupported) return;
    let running = false;
    let cancelled = false;
    const sync = async () => {
      if (running) return;
      running = true;
      try {
        const days = Array.from({ length: SIGNAL_DAYS }, (_, i) => addDays(today, i - SIGNAL_DAYS + 1));
        const readings = new Map<DayKey, Partial<Record<SignalField, number>>>();
        if (healthSupported && (await bodySignalsGranted())) {
          for (const [day, row] of await readBodySignals(days)) readings.set(day, { ...row });
        }
        if (phoneUseGranted()) {
          for (const [day, use] of await readPhoneUse(days)) readings.set(day, { ...readings.get(day), ...use });
        }
        if (!cancelled && readings.size > 0) setSignals(store, readings, today);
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
  }, [store, today]);
  return null;
}
