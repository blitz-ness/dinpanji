/**
 * Time at a computer, from the Dinpanji companion app for Windows, Mac and
 * Linux (see desktop/). The companion notes when someone is using the
 * computer (a key press or mouse move in the last two minutes), never what
 * they do on it, and writes one row per computer and day into the synced
 * store. The phone folds those rows into the day's signals, so late nights
 * at a laptop count as much as late nights on the phone.
 */
import { addDays, isDayKey, type DayKey } from '../dates';
import { coveredMinutes, type TimeSpan } from '../health/health';
import { LATE_FROM_HOUR, LATE_TO_HOUR, type DaySignals } from '../signals/signals';

export interface ComputerDay {
  /** The companion's device id. */
  device: string;
  day: DayKey;
  /** Minutes in use during the day. */
  active: number;
  /** Minutes in use from 11 PM the evening before to 4 AM, or -1 when not measured. */
  late: number;
  /** The longest stretch in use without a break, in minutes. */
  stretch: number;
  /** The computer's name, as its owner set it, for telling two computers apart. */
  name: string;
}

/** Rows older than this are dropped by the companion that wrote them. */
export const COMPUTER_KEEP_DAYS = 60;
/** A pause shorter than this doesn't end a stretch; a break is at least this long. */
export const BREAK_MINUTES = 5;
/** Stretches longer than this are worth a gentle word. */
export const LONG_STRETCH_MINUTES = 90;
export const MAX_NAME_LENGTH = 40;

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

export function computerRowId(device: string, day: DayKey): string {
  return `${device}|${day}`;
}

function minutes(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) return null;
  return Math.round(value);
}

/** Reads a stored row, repairing what it can; null when the row is unusable. */
export function normaliseComputerDay(id: string, row: Record<string, unknown>): ComputerDay | null {
  const bar = id.lastIndexOf('|');
  if (bar <= 0) return null;
  const device = id.slice(0, bar);
  const day = id.slice(bar + 1);
  if (!isDayKey(day)) return null;
  const active = minutes(row.active, DAY_MINUTES);
  if (active === null) return null;
  const late = row.late === -1 ? -1 : (minutes(row.late, (24 - LATE_FROM_HOUR + LATE_TO_HOUR) * 60) ?? -1);
  const stretch = Math.min(active, minutes(row.stretch, DAY_MINUTES) ?? 0);
  const name = typeof row.name === 'string' ? row.name.trim().slice(0, MAX_NAME_LENGTH) : '';
  return { device, day, active, late, stretch, name };
}

function localTime(day: DayKey, hour: number): number {
  const [y, m, n] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1, hour).getTime();
}

/** The longest run of use inside [from, to), joining runs split by pauses shorter than a break. */
export function longestStretch(spans: readonly TimeSpan[], from: number, to: number): number {
  const clipped = spans
    .map((s) => ({ start: Math.max(s.start, from), end: Math.min(s.end, to) }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);
  let best = 0;
  let run: TimeSpan | null = null;
  for (const s of clipped) {
    if (run && s.start - run.end < BREAK_MINUTES * MINUTE) run.end = Math.max(run.end, s.end);
    else run = { ...s };
    best = Math.max(best, run.end - run.start);
  }
  return Math.floor(best / MINUTE);
}

export interface ComputerUse {
  active: number;
  late: number;
  stretch: number;
}

/**
 * Minutes in use, late-night minutes and the longest stretch for each day,
 * from the spans of time the companion saw someone at the computer.
 * `measuredFrom` is when the companion started watching: a night before it
 * counts as not measured rather than as a calm night.
 */
export function computerUseByDay(spans: readonly TimeSpan[], days: readonly DayKey[], measuredFrom: number): Map<DayKey, ComputerUse> {
  const out = new Map<DayKey, ComputerUse>();
  for (const day of days) {
    const from = localTime(day, 0);
    const to = localTime(addDays(day, 1), 0);
    const lateFrom = localTime(addDays(day, -1), LATE_FROM_HOUR);
    out.set(day, {
      active: coveredMinutes(spans, from, to),
      late: measuredFrom <= lateFrom ? coveredMinutes(spans, lateFrom, localTime(day, LATE_TO_HOUR)) : -1,
      stretch: longestStretch(spans, from, to),
    });
  }
  return out;
}

export interface ComputerTotals {
  active: number;
  late: number;
  stretch: number;
  computers: number;
}

/** Each day's use across every computer: minutes added up, the latest night and the longest stretch. */
export function computerTotals(rows: readonly ComputerDay[]): Map<DayKey, ComputerTotals> {
  const out = new Map<DayKey, ComputerTotals>();
  for (const r of rows) {
    const t = out.get(r.day) ?? { active: 0, late: -1, stretch: 0, computers: 0 };
    t.active = Math.min(DAY_MINUTES, t.active + r.active);
    t.late = Math.max(t.late, r.late);
    t.stretch = Math.max(t.stretch, r.stretch);
    t.computers += 1;
    out.set(r.day, t);
  }
  return out;
}

const EMPTY: Omit<DaySignals, 'day'> = { restingHr: 0, hrv: 0, deep: 0, rem: 0, screen: 0, unlocks: 0, late: -1 };

/**
 * The day's signals with computer use folded in. `late` becomes late-night
 * use on any screen, the larger of the phone's and the computers', so every
 * reader of late nights (predictions, the check-up, the profile) sees both;
 * the phone's own figure stays in `phoneLate`.
 */
export function withComputers(signals: readonly DaySignals[], rows: readonly ComputerDay[]): DaySignals[] {
  if (rows.length === 0) return [...signals];
  const totals = computerTotals(rows);
  const byDay = new Map(signals.map((s) => [s.day, s]));
  for (const day of totals.keys()) if (!byDay.has(day)) byDay.set(day, { day, ...EMPTY });
  const out: DaySignals[] = [];
  for (const s of byDay.values()) {
    const t = totals.get(s.day);
    if (!t) {
      out.push(s);
      continue;
    }
    out.push({
      ...s,
      late: Math.max(s.late, t.late),
      phoneLate: s.late,
      computer: t.active,
      computerLate: t.late,
      computerStretch: t.stretch,
    });
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}
