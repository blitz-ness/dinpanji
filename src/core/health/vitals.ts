/**
 * Daily health figures read from Health Connect (which also carries what
 * Google Fit, Samsung Health, watches and scales share into it). One row per
 * day, every field optional; 0 means "not read". Kept apart from the habit
 * readings in health.ts so habits never depend on these.
 */
import { addDays, isDayKey, type DayKey } from '../dates';

export const VITAL_FIELDS = [
  'steps',
  'distance',
  'activeKcal',
  'totalKcal',
  'floors',
  'exercise',
  'hrAvg',
  'hrMin',
  'hrMax',
  'weight',
  'bodyFat',
  'water',
  'foodKcal',
  'spo2',
  'breath',
  'systolic',
  'diastolic',
  'glucose',
  'vo2max',
  'temp',
] as const;
export type VitalField = (typeof VITAL_FIELDS)[number];

export type DayVitals = { day: DayKey } & Partial<Record<VitalField, number>>;

/** Units as stored, and the range a real reading falls in; anything outside is dropped. */
export const VITAL_SPEC: Record<VitalField, { unit: string; min: number; max: number; decimals: number; sum: boolean }> = {
  steps: { unit: 'steps', min: 1, max: 150_000, decimals: 0, sum: true },
  distance: { unit: 'm', min: 1, max: 300_000, decimals: 0, sum: true },
  activeKcal: { unit: 'kcal', min: 1, max: 15_000, decimals: 0, sum: true },
  totalKcal: { unit: 'kcal', min: 1, max: 20_000, decimals: 0, sum: true },
  floors: { unit: 'floors', min: 1, max: 2_000, decimals: 0, sum: true },
  exercise: { unit: 'min', min: 1, max: 1_440, decimals: 0, sum: true },
  hrAvg: { unit: 'bpm', min: 25, max: 230, decimals: 0, sum: false },
  hrMin: { unit: 'bpm', min: 20, max: 230, decimals: 0, sum: false },
  hrMax: { unit: 'bpm', min: 25, max: 250, decimals: 0, sum: false },
  weight: { unit: 'kg', min: 20, max: 400, decimals: 1, sum: false },
  bodyFat: { unit: '%', min: 2, max: 75, decimals: 1, sum: false },
  water: { unit: 'ml', min: 1, max: 15_000, decimals: 0, sum: true },
  foodKcal: { unit: 'kcal', min: 1, max: 20_000, decimals: 0, sum: true },
  spo2: { unit: '%', min: 70, max: 100, decimals: 0, sum: false },
  breath: { unit: '/min', min: 4, max: 60, decimals: 1, sum: false },
  systolic: { unit: 'mmHg', min: 60, max: 260, decimals: 0, sum: false },
  diastolic: { unit: 'mmHg', min: 30, max: 160, decimals: 0, sum: false },
  glucose: { unit: 'mmol/L', min: 1, max: 40, decimals: 1, sum: false },
  vo2max: { unit: 'ml/kg/min', min: 10, max: 95, decimals: 1, sum: false },
  temp: { unit: '°C', min: 33, max: 43, decimals: 1, sum: false },
};

/** How many days of rows are kept. */
export const VITAL_KEEP_DAYS = 120;
/** How many days back each read covers; older days rarely change. */
export const VITAL_READ_DAYS = 7;

/** mg/dL to mmol/L for blood glucose. */
export const MGDL_PER_MMOL = 18.016;

export function cleanVital(field: VitalField, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const { min, max, decimals } = VITAL_SPEC[field];
  if (value < min || value > max) return 0;
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function normaliseVitals(day: string, row: Record<string, unknown>): DayVitals | null {
  if (!isDayKey(day)) return null;
  const out: DayVitals = { day };
  let any = false;
  for (const f of VITAL_FIELDS) {
    const v = cleanVital(f, row[f]);
    if (v > 0) {
      out[f] = v;
      any = true;
    }
  }
  return any ? out : null;
}

/** The days a read covers, oldest first, ending today. */
export function vitalDays(today: DayKey, count = VITAL_READ_DAYS): DayKey[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

export interface VitalSummary {
  field: VitalField;
  /** The newest reading and its day. */
  latest: number;
  latestDay: DayKey;
  /** The mean over the 7 days ending today, over days that have a reading. */
  week: number;
  /** Change of this week's mean against the 7 days before, or null when either week has no reading. */
  change: number | null;
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** One summary per field that has any reading in the last 30 days, in VITAL_FIELDS order. */
export function summariseVitals(rows: readonly DayVitals[], today: DayKey): VitalSummary[] {
  const sorted = [...rows].filter((r) => r.day <= today).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const weekStart = addDays(today, -6);
  const lastStart = addDays(today, -13);
  const monthStart = addDays(today, -29);
  const out: VitalSummary[] = [];
  for (const field of VITAL_FIELDS) {
    const withValue = sorted.filter((r) => (r[field] ?? 0) > 0 && r.day >= monthStart);
    const newest = withValue[withValue.length - 1];
    if (!newest) continue;
    const week = mean(withValue.filter((r) => r.day >= weekStart).map((r) => r[field] ?? 0));
    const before = mean(withValue.filter((r) => r.day >= lastStart && r.day < weekStart).map((r) => r[field] ?? 0));
    const { decimals } = VITAL_SPEC[field];
    const round = (v: number) => Math.round(v * 10 ** decimals) / 10 ** decimals;
    out.push({
      field,
      latest: newest[field] ?? 0,
      latestDay: newest.day,
      week: week === null ? 0 : round(week),
      change: week === null || before === null ? null : round(week - before),
    });
  }
  return out;
}

/** The newest reading of a field, or 0 when there is none. */
export function latestVital(rows: readonly DayVitals[], field: VitalField): number {
  let latest: DayVitals | null = null;
  for (const r of rows) if (r[field] && (!latest || r.day > latest.day)) latest = r;
  return latest?.[field] ?? 0;
}
