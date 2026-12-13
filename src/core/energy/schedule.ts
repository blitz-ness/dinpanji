/**
 * A day's energy as most people feel it, anchored on when they wake (the
 * two-process model of sleep; Rise popularised it as an energy schedule):
 * groggy for about the first 90 minutes, a morning peak, a dip in the early
 * afternoon, a second lift late in the day, then a slow ease off and a wind
 * down in the last hour before bed. Times are minutes after midnight and may
 * pass midnight for late sleepers. It is a guide from the person's own wake
 * and bed times, not a measurement.
 */

export const ENERGY_PHASES = ['groggy', 'peak', 'dip', 'second', 'steady', 'windDown'] as const;
export type EnergyPhase = (typeof ENERGY_PHASES)[number];

export interface EnergyWindow {
  phase: EnergyPhase;
  /** Minutes after midnight on the day the person woke; can pass 1440. */
  start: number;
  end: number;
}

/** Where each phase ends, in minutes after waking. The wind down is the last hour before bed. */
const GROGGY_END = 90;
const PEAK_END = 390;
const DIP_END = 570;
const SECOND_END = 780;
const WIND_DOWN = 60;
/** A waking day shorter than this is treated as this long, so the phases still fit. */
const MIN_DAY = 8 * 60;

/** How long the person is awake, from wake and bed times in minutes after midnight. */
export function awakeMinutes(wake: number, sleep: number): number {
  const length = (((sleep - wake) % 1440) + 1440) % 1440;
  return Math.max(MIN_DAY, length === 0 ? 1440 : length);
}

/** The day's phases in order, each starting where the one before ends. */
export function energySchedule(wake: number, sleep: number): EnergyWindow[] {
  const day = awakeMinutes(wake, sleep);
  const windDownAt = day - WIND_DOWN;
  const cuts: [EnergyPhase, number][] = [
    ['groggy', GROGGY_END],
    ['peak', PEAK_END],
    ['dip', DIP_END],
    ['second', SECOND_END],
    ['steady', windDownAt],
  ];
  const out: EnergyWindow[] = [];
  let from = 0;
  for (const [phase, end] of cuts) {
    const to = Math.min(end, windDownAt);
    if (to > from) {
      out.push({ phase, start: wake + from, end: wake + to });
      from = to;
    }
  }
  out.push({ phase: 'windDown', start: wake + windDownAt, end: wake + day });
  return out;
}

export interface EnergyNow {
  /** The phase now, or null while the person should be asleep. */
  current: EnergyWindow | null;
  /** The phase after this one; while asleep, the first of the next day. */
  next: EnergyWindow;
  /** How far through the waking day it is, from 0 to 1 (1 while asleep). */
  through: number;
}

/** Where `now` (minutes after midnight) falls in the schedule. */
export function energyAt(schedule: readonly EnergyWindow[], now: number): EnergyNow {
  const first = schedule[0]!;
  const last = schedule[schedule.length - 1]!;
  const wake = first.start;
  const day = last.end - wake;
  const since = (((now - wake) % 1440) + 1440) % 1440;
  if (since >= day) return { current: null, next: first, through: 1 };
  const at = wake + since;
  const index = schedule.findIndex((w) => at >= w.start && at < w.end);
  const current = schedule[index]!;
  return { current, next: schedule[index + 1] ?? first, through: since / day };
}

/** The default day when there's no profile yet: up at 06:30, asleep by 23:00. */
export const DEFAULT_DAY = { wake: 6 * 60 + 30, sleep: 23 * 60 };

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutesOf(time: unknown): number | null {
  const m = typeof time === 'string' ? CLOCK.exec(time) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Wake and bed times, in minutes since midnight, straight from the saved
 * profile's JSON. Reading only these two keeps the whole profile code out of
 * the card's bundle. Null when there's no profile.
 */
export function dayFromProfile(raw: unknown): { wake: number; sleep: number } | null {
  if (typeof raw !== 'string' || !raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const p = v as { wake?: unknown; sleep?: unknown };
  return { wake: minutesOf(p.wake) ?? DEFAULT_DAY.wake, sleep: minutesOf(p.sleep) ?? DEFAULT_DAY.sleep };
}
