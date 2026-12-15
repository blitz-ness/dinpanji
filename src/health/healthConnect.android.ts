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
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

import { addDays, type DayKey } from '@/core/dates';
import { nightSleep, nightWindow, type SleepSpan } from '@/core/daylog/daylog';
import type { HealthReadings, HealthSource } from '@/core/health/health';
import type { VitalField } from '@/core/health/vitals';
import { stageMinutes } from '@/core/signals/signals';

import type { BodyReading } from './healthConnect';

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

/** Health Connect sleep stages that mean awake or out of bed. */
const AWAKE_STAGES = new Set([1, 3, 7]);

function sleepGrantedIn(granted: { accessType: string; recordType: string }[]): boolean {
  return granted.some((p) => p.accessType === 'read' && p.recordType === 'SleepSession');
}

/** Asks for read access to sleep and says whether it was granted. */
export async function requestSleep(): Promise<boolean> {
  if (!(await init())) return false;
  try {
    return sleepGrantedIn(await requestPermission([{ accessType: 'read', recordType: 'SleepSession' }]));
  } catch {
    return false;
  }
}

export async function sleepGranted(): Promise<boolean> {
  if (!(await init())) return false;
  try {
    return sleepGrantedIn(await getGrantedPermissions());
  } catch {
    return false;
  }
}

/** Minutes slept the night before each day, or nothing for a day with no data. */
export async function readSleep(days: DayKey[]): Promise<Map<DayKey, number>> {
  const out = new Map<DayKey, number>();
  if (days.length === 0 || !(await init())) return out;
  try {
    for (const day of days) {
      const { from, to } = nightWindow(day);
      const { records } = await readRecords('SleepSession', {
        timeRangeFilter: { operator: 'between', startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString() },
      });
      const spans: SleepSpan[] = [];
      for (const r of records) {
        const stages = r.stages ?? [];
        if (stages.length === 0) {
          spans.push({ start: Date.parse(r.startTime), end: Date.parse(r.endTime), asleep: true });
          continue;
        }
        for (const s of stages) {
          spans.push({ start: Date.parse(s.startTime), end: Date.parse(s.endTime), asleep: !AWAKE_STAGES.has(s.stage) });
        }
      }
      const minutes = nightSleep(spans, day);
      if (minutes > 0) out.set(day, minutes);
    }
  } catch {
    // Nothing read, so nothing is filled in.
  }
  return out;
}

const BODY_RECORDS = ['RestingHeartRate', 'HeartRateVariabilityRmssd'] as const;

function bodyGrantedIn(granted: { accessType: string; recordType: string }[]): boolean {
  return BODY_RECORDS.some((r) => granted.some((p) => p.accessType === 'read' && p.recordType === r));
}

/** Asks for resting heart rate, HRV and sleep (for its stages); true when heart data was granted. */
export async function requestBodySignals(): Promise<boolean> {
  if (!(await init())) return false;
  try {
    return bodyGrantedIn(
      await requestPermission([
        ...BODY_RECORDS.map((recordType) => ({ accessType: 'read' as const, recordType })),
        { accessType: 'read', recordType: 'SleepSession' },
      ]),
    );
  } catch {
    return false;
  }
}

export async function bodySignalsGranted(): Promise<boolean> {
  if (!(await init())) return false;
  try {
    return bodyGrantedIn(await getGrantedPermissions());
  } catch {
    return false;
  }
}

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

/**
 * Resting heart rate and HRV measured between the evening before and the
 * early afternoon of each day (so overnight readings count for the morning
 * they lead into), and the night's deep and REM minutes.
 */
export async function readBodySignals(days: DayKey[]): Promise<Map<DayKey, Partial<BodyReading>>> {
  const out = new Map<DayKey, Partial<BodyReading>>();
  if (days.length === 0 || !(await init())) return out;
  for (const day of days) {
    const { from, to } = nightWindow(day);
    const timeRangeFilter = { operator: 'between' as const, startTime: new Date(from).toISOString(), endTime: new Date(to).toISOString() };
    const row: Partial<BodyReading> = {};
    try {
      const { records } = await readRecords('RestingHeartRate', { timeRangeFilter });
      const v = mean(records.map((r) => r.beatsPerMinute));
      if (v > 0) row.restingHr = v;
    } catch {
      // Not granted or not there.
    }
    try {
      const { records } = await readRecords('HeartRateVariabilityRmssd', { timeRangeFilter });
      const v = mean(records.map((r) => r.heartRateVariabilityMillis));
      if (v > 0) row.hrv = v;
    } catch {
      // Not granted or not there.
    }
    try {
      const { records } = await readRecords('SleepSession', { timeRangeFilter });
      const stages = records.flatMap((r) =>
        (r.stages ?? []).map((s) => ({
          start: Date.parse(s.startTime),
          end: Date.parse(s.endTime),
          kind: s.stage === 5 ? ('deep' as const) : s.stage === 6 ? ('rem' as const) : ('other' as const),
        })),
      );
      const { deep, rem } = stageMinutes(stages, from, to);
      if (deep > 0) row.deep = deep;
      if (rem > 0) row.rem = rem;
    } catch {
      // Not granted or not there.
    }
    if (Object.keys(row).length > 0) out.set(day, row);
  }
  return out;
}

/**
 * Every Health Connect record the health page reads. Google Fit, Samsung
 * Health, watches and smart scales share into Health Connect, so this covers
 * their data too. Cycle tracking and sexual activity are left out on purpose.
 */
const VITAL_RECORDS = [
  'Steps',
  'Distance',
  'ActiveCaloriesBurned',
  'TotalCaloriesBurned',
  'FloorsClimbed',
  'ExerciseSession',
  'HeartRate',
  'Weight',
  'BodyFat',
  'Hydration',
  'Nutrition',
  'OxygenSaturation',
  'RespiratoryRate',
  'BloodPressure',
  'BloodGlucose',
  'Vo2Max',
  'BodyTemperature',
] as const;

type GrantList = { accessType: string; recordType: string }[];

function vitalsGrantedIn(granted: GrantList): string[] {
  return VITAL_RECORDS.filter((r) => granted.some((p) => p.accessType === 'read' && p.recordType === r));
}

/**
 * Asks for every record above, plus reading in the background and reading
 * past 30 days. Returns how many records were granted.
 */
export async function requestVitals(): Promise<number> {
  if (!(await init())) return 0;
  try {
    const granted = await requestPermission([
      ...VITAL_RECORDS.map((recordType) => ({ accessType: 'read' as const, recordType })),
      { accessType: 'read', recordType: 'BackgroundAccessPermission' },
      { accessType: 'read', recordType: 'ReadHealthDataHistory' },
    ]);
    return vitalsGrantedIn(granted).length;
  } catch {
    return 0;
  }
}

export async function vitalsGranted(): Promise<number> {
  if (!(await init())) return 0;
  try {
    return vitalsGrantedIn(await getGrantedPermissions()).length;
  } catch {
    return 0;
  }
}

/** True when Health Connect lets Dinpanji read while it is closed. */
export async function backgroundGranted(): Promise<boolean> {
  if (!(await init())) return false;
  try {
    return (await getGrantedPermissions()).some((p) => p.recordType === 'BackgroundAccessPermission');
  } catch {
    return false;
  }
}

function last<T extends { time: string }>(records: T[]): T | undefined {
  return [...records].sort((a, b) => Date.parse(a.time) - Date.parse(b.time)).pop();
}

/** Runs one read, keeping what it found; a record that isn't granted reads as nothing. */
async function attempt(row: Partial<Record<VitalField, number>>, read: () => Promise<Partial<Record<VitalField, number>>>) {
  try {
    for (const [k, v] of Object.entries(await read()) as [VitalField, number | undefined][]) if (v !== undefined && v > 0) row[k] = v;
  } catch {
    // Not granted or not there.
  }
}

/**
 * Totals and averages per day for every granted record. Sums (steps, energy,
 * water) are totals for the day; spot readings (weight, oxygen, temperature)
 * are the day's last reading, or its average for heart rate and blood pressure.
 */
export async function readVitals(days: DayKey[]): Promise<Map<DayKey, Partial<Record<VitalField, number>>>> {
  const out = new Map<DayKey, Partial<Record<VitalField, number>>>();
  if (days.length === 0 || !(await init())) return out;
  const granted = new Set(vitalsGrantedIn(await getGrantedPermissions().catch(() => [] as GrantList)));
  if (granted.size === 0) return out;
  const has = (r: (typeof VITAL_RECORDS)[number]) => granted.has(r);
  for (const day of days) {
    const timeRangeFilter = range(day);
    const row: Partial<Record<VitalField, number>> = {};
    if (has('Steps'))
      await attempt(row, async () => ({ steps: (await aggregateRecord({ recordType: 'Steps', timeRangeFilter })).COUNT_TOTAL }));
    if (has('Distance'))
      await attempt(row, async () => ({
        distance: (await aggregateRecord({ recordType: 'Distance', timeRangeFilter })).DISTANCE?.inMeters,
      }));
    if (has('ActiveCaloriesBurned'))
      await attempt(row, async () => ({
        activeKcal: (await aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter })).ACTIVE_CALORIES_TOTAL?.inKilocalories,
      }));
    if (has('TotalCaloriesBurned'))
      await attempt(row, async () => ({
        totalKcal: (await aggregateRecord({ recordType: 'TotalCaloriesBurned', timeRangeFilter })).ENERGY_TOTAL?.inKilocalories,
      }));
    if (has('FloorsClimbed'))
      await attempt(row, async () => ({
        floors: (await aggregateRecord({ recordType: 'FloorsClimbed', timeRangeFilter })).FLOORS_CLIMBED_TOTAL,
      }));
    if (has('ExerciseSession'))
      await attempt(row, async () => ({
        exercise: Math.round(
          ((await aggregateRecord({ recordType: 'ExerciseSession', timeRangeFilter })).EXERCISE_DURATION_TOTAL?.inSeconds ?? 0) / 60,
        ),
      }));
    if (has('HeartRate'))
      await attempt(row, async () => {
        const r = await aggregateRecord({ recordType: 'HeartRate', timeRangeFilter });
        return r.MEASUREMENTS_COUNT > 0 ? { hrAvg: r.BPM_AVG, hrMin: r.BPM_MIN, hrMax: r.BPM_MAX } : {};
      });
    if (has('Weight'))
      await attempt(row, async () => ({ weight: last((await readRecords('Weight', { timeRangeFilter })).records)?.weight.inKilograms }));
    if (has('BodyFat'))
      await attempt(row, async () => ({ bodyFat: last((await readRecords('BodyFat', { timeRangeFilter })).records)?.percentage }));
    if (has('Hydration'))
      await attempt(row, async () => ({
        water: (await aggregateRecord({ recordType: 'Hydration', timeRangeFilter })).VOLUME_TOTAL?.inMilliliters,
      }));
    if (has('Nutrition'))
      await attempt(row, async () => ({
        foodKcal: (await aggregateRecord({ recordType: 'Nutrition', timeRangeFilter })).ENERGY_TOTAL?.inKilocalories,
      }));
    if (has('OxygenSaturation'))
      await attempt(row, async () => ({
        spo2: last((await readRecords('OxygenSaturation', { timeRangeFilter })).records)?.percentage,
      }));
    if (has('RespiratoryRate'))
      await attempt(row, async () => ({ breath: last((await readRecords('RespiratoryRate', { timeRangeFilter })).records)?.rate }));
    if (has('BloodPressure'))
      await attempt(row, async () => {
        const r = await aggregateRecord({ recordType: 'BloodPressure', timeRangeFilter });
        return { systolic: r.SYSTOLIC_AVG?.inMillimetersOfMercury, diastolic: r.DIASTOLIC_AVG?.inMillimetersOfMercury };
      });
    if (has('BloodGlucose'))
      await attempt(row, async () => ({
        glucose: last((await readRecords('BloodGlucose', { timeRangeFilter })).records)?.level.inMillimolesPerLiter,
      }));
    if (has('Vo2Max'))
      await attempt(row, async () => ({
        vo2max: last((await readRecords('Vo2Max', { timeRangeFilter })).records)?.vo2MillilitersPerMinuteKilogram,
      }));
    if (has('BodyTemperature'))
      await attempt(row, async () => ({
        temp: last((await readRecords('BodyTemperature', { timeRangeFilter })).records)?.temperature.inCelsius,
      }));
    if (Object.keys(row).length > 0) out.set(day, row);
  }
  return out;
}
