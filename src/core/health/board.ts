/** Readings shaped for the charts on the health page. A day without a reading is 0. */
import { addDays, type DayKey } from '../dates';

/** The seven days ending today, oldest first. */
export function weekDays(today: DayKey): DayKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
}

/** One figure for each day of the week ending today. */
export function week<T extends { day: DayKey }>(rows: readonly T[], today: DayKey, pick: (row: T) => number | undefined): number[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return weekDays(today).map((day) => {
    const row = byDay.get(day);
    return Math.max(0, (row && pick(row)) || 0);
  });
}

/** The readings of the last 30 days, oldest first, leaving out days without one. */
export function month<T extends { day: DayKey }>(rows: readonly T[], today: DayKey, pick: (row: T) => number | undefined): number[] {
  const from = addDays(today, -29);
  return rows
    .filter((r) => r.day >= from && r.day <= today)
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map((r) => pick(r) ?? 0)
    .filter((v) => v > 0);
}

/** How far from the usual the gauge reaches on each side. */
const REACH = 0.3;

/** Where today sits on a gauge with the usual in the middle: 0 is well under it, 1 well over. */
export function againstUsual(value: number, usual: number): number {
  return Math.max(0, Math.min(1, 0.5 + (value / usual - 1) / (2 * REACH)));
}
