/**
 * The figures behind the Trends tab: how the habits went this week, month or
 * year against the one before, the Charge for each day, and how sleep, steps,
 * resting heart rate and weight compare with their 90-day average.
 */
import { addDays, type DayKey } from '../dates';
import type { DaySummary } from '../habits/stats';

export type TrendRange = 'week' | 'month' | 'year';
export const RANGE_DAYS: Record<TrendRange, number> = { week: 7, month: 30, year: 364 };
/** A Charge at or above this earns a crown in Trends. */
export const CROWN = 85;

export interface TrendBar {
  /** The first day the bar covers. */
  day: DayKey;
  done: number;
  planned: number;
  /** done / planned, or null with nothing planned. */
  rate: number | null;
}

const rateOf = (done: number, planned: number) => (planned === 0 ? null : done / planned);

/** Bars for the chart: one per day for a week or month, one per four weeks for a year. */
export function habitBars(days: readonly DaySummary[], range: TrendRange): TrendBar[] {
  const span = range === 'year' ? 28 : 1;
  const bars: TrendBar[] = [];
  for (let i = 0; i < days.length; i += span) {
    const part = days.slice(i, i + span);
    const done = part.reduce((s, d) => s + d.done, 0);
    const planned = part.reduce((s, d) => s + d.planned, 0);
    if (part[0]) bars.push({ day: part[0].day, done, planned, rate: rateOf(done, planned) });
  }
  return bars;
}

export interface RangeRate {
  rate: number | null;
  /** This range's rate minus the one before, in points from -1 to 1, or null when either is empty. */
  change: number | null;
}

/** The rate over the last `RANGE_DAYS[range]` days of `days` and its change from the range before; `days` must hold both ranges. */
export function rangeRate(days: readonly DaySummary[], range: TrendRange): RangeRate {
  const n = RANGE_DAYS[range];
  const now = days.slice(-n);
  const before = days.slice(-2 * n, -n);
  const sum = (list: readonly DaySummary[]) =>
    rateOf(
      list.reduce((s, d) => s + d.done, 0),
      list.reduce((s, d) => s + d.planned, 0),
    );
  const rate = sum(now);
  const last = before.length === n ? sum(before) : null;
  return { rate, change: rate !== null && last !== null ? rate - last : null };
}

export type Direction = 'up' | 'down' | 'flat';

export interface HealthTrend {
  field: 'sleep' | 'steps' | 'restingHr' | 'weight';
  /** The average of the last 7 days with a reading. */
  recent: number;
  /** The average of the last 90 days with a reading. */
  usual: number;
  direction: Direction;
  /** The last 30 days' readings, oldest first, for a small line. */
  series: number[];
}

/** How far from usual, as a share, still counts as no change. */
const FLAT: Record<HealthTrend['field'], number> = { sleep: 0.03, steps: 0.08, restingHr: 0.03, weight: 0.01 };

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Compares the last week with the last 90 days for one daily figure (0 means not read).
 * Null with fewer than three readings this week or ten in the 90 days.
 */
export function healthTrend(field: HealthTrend['field'], byDay: ReadonlyMap<DayKey, number>, today: DayKey): HealthTrend | null {
  const recent: number[] = [];
  const usual: number[] = [];
  const series: number[] = [];
  for (let i = 0; i < 90; i++) {
    const v = byDay.get(addDays(today, -i)) ?? 0;
    if (v <= 0) continue;
    usual.push(v);
    if (i < 7) recent.push(v);
    if (i < 30) series.unshift(v);
  }
  if (recent.length < 3 || usual.length < 10) return null;
  const r = mean(recent);
  const u = mean(usual);
  const share = (r - u) / u;
  return { field, recent: r, usual: u, direction: Math.abs(share) <= FLAT[field] ? 'flat' : share > 0 ? 'up' : 'down', series };
}

/** One Charge value per bar: the day's score for a week or month, the average over four weeks for a year. */
export function chargeDots(scores: readonly (number | null)[], range: TrendRange): (number | null)[] {
  if (range !== 'year') return [...scores];
  const out: (number | null)[] = [];
  for (let i = 0; i < scores.length; i += 28) {
    const part = scores.slice(i, i + 28).filter((s): s is number => s !== null);
    out.push(part.length === 0 ? null : Math.round(mean(part)));
  }
  return out;
}
