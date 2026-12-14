/**
 * Signals from a watch and the phone, one row per day, read on the device:
 * resting heart rate and heart rate variability (HRV) from Health Connect,
 * deep and REM sleep from the night's sleep stages, and, with usage access,
 * screen time, unlocks and late-night phone use. They feed the prediction
 * model, the one-tap guess, the profile and the health check-up. Every field
 * is optional, and 0 means "not read".
 */
import { addDays, isDayKey, type DayKey } from '../dates';
import { coveredMinutes, type TimeSpan } from '../health/health';

export interface DaySignals {
  day: DayKey;
  /** Beats per minute, or 0. */
  restingHr: number;
  /** HRV (RMSSD) in milliseconds, usually measured overnight, or 0. */
  hrv: number;
  /** Minutes of deep and REM sleep the night before, or 0. */
  deep: number;
  rem: number;
  /** Minutes the screen was on during the day, or 0. */
  screen: number;
  /** Times the phone was unlocked during the day, or 0. */
  unlocks: number;
  /**
   * Minutes of screen time from 11 PM to 4 AM the night before, or -1 when not
   * read. With a computer companion, the larger of the phone's and the
   * computers' (see core/computer).
   */
  late: number;
  /** The phone's own late-night minutes, set when computer use was folded in. */
  phoneLate?: number;
  /** Minutes at a computer during the day, from the companion app. */
  computer?: number;
  /** Minutes at a computer from 11 PM to 4 AM the night before, or -1. */
  computerLate?: number;
  /** The longest stretch at a computer without a break, in minutes. */
  computerStretch?: number;
}

/** The fields stored in the signals table; the computer fields are folded in when read. */
export type SignalField = 'restingHr' | 'hrv' | 'deep' | 'rem' | 'screen' | 'unlocks' | 'late';
export const SIGNAL_FIELDS: SignalField[] = ['restingHr', 'hrv', 'deep', 'rem', 'screen', 'unlocks', 'late'];

const LIMITS: Record<SignalField, [number, number]> = {
  restingHr: [25, 200],
  hrv: [3, 300],
  deep: [1, 600],
  rem: [1, 600],
  screen: [1, 24 * 60],
  unlocks: [1, 2000],
  late: [0, 5 * 60],
};

/** Late-night use is counted from this hour the evening before... */
export const LATE_FROM_HOUR = 23;
/** ...to this hour in the morning. */
export const LATE_TO_HOUR = 4;
/** Days needed before a personal baseline means anything. */
export const BASELINE_DAYS = 7;
/** HRV this far under its baseline, and a resting heart rate this far over it, are worth a word. */
export const HRV_LOW_RATIO = 0.85;
export const HR_HIGH_BPM = 5;
/** Late-night use above this counts as a late night on the phone. */
export const LATE_MINUTES = 30;

export function cleanSignal(field: SignalField, value: unknown): number {
  if (field === 'late' && value === 0) return 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) return field === 'late' ? -1 : 0;
  const [min, max] = LIMITS[field];
  if (value < min || value > max) return field === 'late' ? -1 : 0;
  return Math.round(value);
}

export function normaliseSignals(day: string, row: Record<string, unknown>): DaySignals | null {
  if (!isDayKey(day)) return null;
  const out = { day } as DaySignals;
  for (const f of SIGNAL_FIELDS) out[f] = cleanSignal(f, row[f]);
  return SIGNAL_FIELDS.some((f) => (f === 'late' ? out.late >= 0 : out[f] > 0)) ? out : null;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** The usual value over the 28 days before `day`, or null with fewer than a week of readings. */
export function baseline(signals: readonly DaySignals[], day: DayKey, field: 'restingHr' | 'hrv'): number | null {
  const from = addDays(day, -28);
  const values = signals.filter((s) => s.day >= from && s.day < day && s[field] > 0).map((s) => s[field]);
  return values.length >= BASELINE_DAYS ? median(values) : null;
}

export interface BodyState {
  /** HRV against its baseline as a ratio (1 is usual), or null. */
  hrvRatio: number | null;
  /** Resting heart rate minus its baseline in bpm, or null. */
  hrDelta: number | null;
  /** Late-night phone minutes the night before, or null when not read. */
  late: number | null;
}

export function bodyState(signals: readonly DaySignals[], day: DayKey): BodyState {
  const today = signals.find((s) => s.day === day);
  const hrvBase = baseline(signals, day, 'hrv');
  const hrBase = baseline(signals, day, 'restingHr');
  return {
    hrvRatio: today && today.hrv > 0 && hrvBase ? today.hrv / hrvBase : null,
    hrDelta: today && today.restingHr > 0 && hrBase ? today.restingHr - hrBase : null,
    late: today && today.late >= 0 ? today.late : null,
  };
}

/** True when the body looks under strain today: HRV well below usual or resting heart rate well above. */
export function strained(state: BodyState): boolean {
  return (state.hrvRatio !== null && state.hrvRatio < HRV_LOW_RATIO) || (state.hrDelta !== null && state.hrDelta >= HR_HIGH_BPM);
}

function localTime(day: DayKey, hour: number): number {
  const [y, m, n] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1, hour).getTime();
}

export interface PhoneUse {
  screen: number;
  unlocks: number;
  late: number;
}

/**
 * Screen time, unlocks and late-night use per day, from the times the screen
 * was on and the unlock times the phone reports.
 */
export function phoneUseByDay(screenOn: readonly TimeSpan[], unlocks: readonly number[], days: readonly DayKey[]): Map<DayKey, PhoneUse> {
  const out = new Map<DayKey, PhoneUse>();
  for (const day of days) {
    const from = localTime(day, 0);
    const to = localTime(addDays(day, 1), 0);
    const late = coveredMinutes(screenOn, localTime(addDays(day, -1), LATE_FROM_HOUR), localTime(day, LATE_TO_HOUR));
    out.set(day, {
      screen: coveredMinutes(screenOn, from, to),
      unlocks: unlocks.filter((t) => t >= from && t < to).length,
      late,
    });
  }
  return out;
}

/** Deep and REM minutes from sleep stages already clipped to the night. */
export function stageMinutes(
  stages: readonly (TimeSpan & { kind: 'deep' | 'rem' | 'other' })[],
  from: number,
  to: number,
): { deep: number; rem: number } {
  return {
    deep: coveredMinutes(
      stages.filter((s) => s.kind === 'deep'),
      from,
      to,
    ),
    rem: coveredMinutes(
      stages.filter((s) => s.kind === 'rem'),
      from,
      to,
    ),
  };
}
