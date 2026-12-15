/**
 * One pass over everything Dinpanji reads from the phone's health store and
 * usage stats: habits linked to steps or exercise, the watch signals the
 * burnout forecast uses, and the daily health figures. The app runs it when it
 * opens, every half hour while it is open, and in the background.
 */
import type { MergeableStore, Store } from 'tinybase';

import { addDays, type DayKey } from '@/core/dates';
import { HEALTH_SOURCES, healthDays, healthWrites, neededSources, type HealthReadings } from '@/core/health/health';
import { vitalDays, type VitalField } from '@/core/health/vitals';
import type { SignalField } from '@/core/signals/signals';
import { phoneUseGranted, phoneUseSupported, readPhoneUse } from '@/phone/phoneUse';
import { applyHealthWrites } from '@/store/actions';
import { TABLES, tableToCheckIns, tableToHabits } from '@/store/rows';
import { setSignals } from '@/store/signals';
import { setVitals } from '@/store/vitals';

import {
  bodySignalsGranted,
  grantedHealth,
  healthKeepOnZero,
  healthSupported,
  readBodySignals,
  readHealth,
  readVitals,
  vitalsGranted,
} from './healthConnect';

/** How many days back the watch and phone signals are read each time. */
const SIGNAL_DAYS = 7;
/** How often the open app reads again. */
export const RESYNC_MS = 30 * 60 * 1000;

export interface HealthRead {
  habitReadings: HealthReadings;
  signals: Map<DayKey, Partial<Record<SignalField, number>>>;
  vitals: Map<DayKey, Partial<Record<VitalField, number>>>;
}

/** Reads from the phone; writes nothing. Each part reads only what was granted. */
export async function readAll(store: Store | MergeableStore, today: DayKey): Promise<HealthRead> {
  const read: HealthRead = { habitReadings: {}, signals: new Map(), vitals: new Map() };
  if (!healthSupported && !phoneUseSupported) return read;
  if (healthSupported) {
    const habits = tableToHabits(store.getTable(TABLES.habits), today);
    const needed = neededSources(habits);
    if (needed.length > 0) {
      const granted = await grantedHealth();
      const wanted = HEALTH_SOURCES.filter((s) => needed.includes(s) && granted.includes(s));
      if (wanted.length > 0) read.habitReadings = await readHealth(wanted, healthDays(today));
    }
    const days = Array.from({ length: SIGNAL_DAYS }, (_, i) => addDays(today, i - SIGNAL_DAYS + 1));
    if (await bodySignalsGranted()) for (const [day, row] of await readBodySignals(days)) read.signals.set(day, { ...row });
    if ((await vitalsGranted()) > 0) read.vitals = await readVitals(vitalDays(today));
  }
  if (phoneUseSupported && phoneUseGranted()) {
    const days = Array.from({ length: SIGNAL_DAYS }, (_, i) => addDays(today, i - SIGNAL_DAYS + 1));
    try {
      for (const [day, use] of await readPhoneUse(days)) read.signals.set(day, { ...read.signals.get(day), ...use });
    } catch {
      // Usage stats can't be read here; keep the rest.
    }
  }
  return read;
}

/** Writes what was read, against the store as it is now. */
export function writeAll(store: Store | MergeableStore, read: HealthRead, today: DayKey, now: number): void {
  if (Object.keys(read.habitReadings).length > 0) {
    const habits = tableToHabits(store.getTable(TABLES.habits), today);
    const checkIns = tableToCheckIns(store.getTable(TABLES.checkIns));
    applyHealthWrites(store, healthWrites(habits, read.habitReadings, checkIns, today, { keepOnZero: healthKeepOnZero }), now);
  }
  if (read.signals.size > 0) setSignals(store, read.signals, today);
  if (read.vitals.size > 0) setVitals(store, read.vitals, today);
}

export async function syncAll(store: Store | MergeableStore, today: DayKey, now = Date.now()): Promise<void> {
  writeAll(store, await readAll(store, today), today, now);
}
