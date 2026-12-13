/**
 * Reads steps and exercise minutes from Health Connect. Only reads: Dinpanji
 * never writes to Health Connect. Every call catches its own errors, so a
 * phone without Health Connect simply has nothing to read.
 */
import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

import { addDays, type DayKey } from '@/core/dates';
import type { HealthReadings, HealthSource } from '@/core/health/health';

export type HealthStatus = 'ready' | 'needsUpdate' | 'unavailable';

export const healthSupported = true;
/** The i18n block that names this phone's health store. */
export const healthText = 'health';
/** Whether a reading of 0 may mean "no access", so it mustn't clear a row. */
export const healthKeepOnZero = false;

const RECORD: Record<HealthSource, 'Steps' | 'ExerciseSession'> = { steps: 'Steps', exercise: 'ExerciseSession' };

let ready: Promise<boolean> | null = null;

async function init(): Promise<boolean> {
  ready ??= (async () => {
    try {
      if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
      return await initialize();
    } catch {
      return false;
    }
  })();
  const ok = await ready;
  if (!ok) ready = null;
  return ok;
}

export async function healthStatus(): Promise<HealthStatus> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return 'ready';
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsUpdate';
  } catch {
    // Treated as unavailable.
  }
  return 'unavailable';
}

function sourcesIn(granted: { accessType: string; recordType: string }[]): HealthSource[] {
  return (Object.keys(RECORD) as HealthSource[]).filter((s) => granted.some((p) => p.accessType === 'read' && p.recordType === RECORD[s]));
}

/** Asks for read access to the sources and returns the ones granted. */
export async function requestHealth(sources: HealthSource[]): Promise<HealthSource[]> {
  if (!(await init())) return [];
  try {
    const granted = await requestPermission(sources.map((s) => ({ accessType: 'read' as const, recordType: RECORD[s] })));
    return sourcesIn(granted);
  } catch {
    return [];
  }
}

export async function grantedHealth(): Promise<HealthSource[]> {
  if (!(await init())) return [];
  try {
    return sourcesIn(await getGrantedPermissions());
  } catch {
    return [];
  }
}

/** A day from local midnight to the next local midnight. */
function range(day: DayKey) {
  const start = (d: DayKey) => {
    const [y, m, n] = d.split('-').map(Number);
    return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1).toISOString();
  };
  return { operator: 'between' as const, startTime: start(day), endTime: start(addDays(day, 1)) };
}

/** Totals per day: steps, or exercise minutes. Health Connect removes double counting across apps. */
export async function readHealth(sources: HealthSource[], days: DayKey[]): Promise<HealthReadings> {
  const out: HealthReadings = {};
  if (sources.length === 0 || !(await init())) return out;
  for (const source of sources) {
    const totals = new Map<DayKey, number>();
    try {
      for (const day of days) {
        if (source === 'steps') {
          const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: range(day) });
          totals.set(day, r.COUNT_TOTAL ?? 0);
        } else {
          const r = await aggregateRecord({ recordType: 'ExerciseSession', timeRangeFilter: range(day) });
          totals.set(day, Math.round((r.EXERCISE_DURATION_TOTAL?.inSeconds ?? 0) / 60));
        }
      }
      out[source] = totals;
    } catch {
      // Leave this source out, so nothing already filled in is taken away.
    }
  }
  return out;
}

export function openHealthSettings(): void {
  try {
    openHealthConnectSettings();
  } catch {
    // Nothing to open.
  }
}
