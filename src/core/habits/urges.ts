/**
 * Break-a-habit mode. For a habit you are quitting, you log each urge you let
 * pass and each slip. The app counts the days since the last slip, the
 * longest run without one, and when and why urges come, so you can make the
 * cue invisible and the habit hard to reach (Atomic Habits, the inversion of
 * the four laws). A slip is one day, never the end of the run you built:
 * the advice is never to miss twice.
 */
import { daysBetween, isDayKey, type DayKey } from '../dates';
import { dayPartOf, type DayPart } from './stats';

export const URGE_TRIGGERS = ['stress', 'boredom', 'tired', 'people', 'place', 'other'] as const;
export type UrgeTrigger = (typeof URGE_TRIGGERS)[number];

/** One urge on one device: let pass, or given in to (a slip). */
export interface Urge {
  /** `${device}|${at}`, so the same urge from two syncs is one row. */
  id: string;
  habitId: string;
  day: DayKey;
  /** When it was logged, in milliseconds since 1970. */
  at: number;
  device: string;
  slipped: boolean;
  /** What set it off, or '' when not said. */
  trigger: UrgeTrigger | '';
}

export function urgeId(device: string, at: number): string {
  return `${device}|${at}`;
}

/** Reads an urge from synced data; null for anything that can't be trusted. */
export function normaliseUrge(id: string, value: Record<string, unknown>): Urge | null {
  const { habitId, day, at, device, slipped, trigger } = value;
  if (typeof habitId !== 'string' || !habitId || !isDayKey(day)) return null;
  if (typeof at !== 'number' || !Number.isFinite(at) || typeof device !== 'string') return null;
  return {
    id,
    habitId,
    day,
    at,
    device,
    slipped: slipped === true,
    trigger: typeof trigger === 'string' && (URGE_TRIGGERS as readonly string[]).includes(trigger) ? (trigger as UrgeTrigger) : '',
  };
}

export interface QuitStats {
  /** Whole days since the last slip, or since the habit started when there has been none. */
  daysClean: number;
  /** The longest run of days without a slip, this one included. */
  longestRun: number;
  slipsTotal: number;
  /** Urges let pass in the last 7 days, today included. */
  passedThisWeek: number;
  /** Slips in the last 7 days, today included. */
  slipsThisWeek: number;
  /** The trigger named most often, or null when none was named. */
  topTrigger: UrgeTrigger | null;
  /** The part of the day urges come most, or null with no urges. */
  peakPart: DayPart | null;
  slippedToday: boolean;
}

function most<T extends string>(counts: Map<T, number>): T | null {
  let best: T | null = null;
  for (const [key, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = key;
  return best;
}

/** The numbers shown for a habit being quit. Urges after today and before the start are ignored. */
export function quitStats(urges: Urge[], startDay: DayKey, today: DayKey): QuitStats {
  const mine = urges.filter((u) => u.day <= today && u.day >= startDay);
  const slipDays = [...new Set(mine.filter((u) => u.slipped).map((u) => u.day))].sort();

  let longestRun = 0;
  let from: DayKey | null = null;
  for (const day of slipDays) {
    longestRun = Math.max(longestRun, from === null ? daysBetween(startDay, day) : daysBetween(from, day) - 1);
    from = day;
  }
  const last = slipDays.at(-1);
  const daysClean = Math.max(0, last === undefined ? daysBetween(startDay, today) : daysBetween(last, today));
  longestRun = Math.max(longestRun, daysClean);

  const triggers = new Map<UrgeTrigger, number>();
  const parts = new Map<DayPart, number>();
  let passedThisWeek = 0;
  let slipsThisWeek = 0;
  for (const u of mine) {
    if (u.trigger) triggers.set(u.trigger, (triggers.get(u.trigger) ?? 0) + 1);
    const part = dayPartOf(new Date(u.at).getHours());
    parts.set(part, (parts.get(part) ?? 0) + 1);
    if (daysBetween(u.day, today) < 7) {
      if (u.slipped) slipsThisWeek++;
      else passedThisWeek++;
    }
  }

  return {
    daysClean,
    longestRun,
    slipsTotal: mine.filter((u) => u.slipped).length,
    passedThisWeek,
    slipsThisWeek,
    topTrigger: most(triggers),
    peakPart: most(parts),
    slippedToday: last === today,
  };
}
