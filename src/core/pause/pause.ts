/**
 * Gentle seasons (Wabi-Sabi, Wintering, Ikigai): a stretch of days when habits
 * rest because life asks for it, such as illness, travel, grief or a hard
 * week. Every habit treats a paused day as a rest day: strength holds still,
 * nothing counts as missed, reminders stay quiet and the pet keeps you
 * company instead of waiting for you.
 */
import { addDays, daysBetween, isDayKey, minDay, type DayKey } from '../dates';
import type { RestDay } from '../habits/types';

export const PAUSE_REASONS = ['ill', 'travel', 'hard', 'care', 'other'] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];

/** A season runs at most this long, so one left open by mistake doesn't hide months of habits. */
export const MAX_PAUSE_DAYS = 90;
export const MAX_PAUSE_NOTE = 200;
/** After this many days of an open season, the app asks gently whether it's time to come back. */
export const CHECK_BACK_DAYS = 14;

export interface Pause {
  id: string;
  from: DayKey;
  /** The last day of the season, or '' while it is open. */
  to: DayKey | '';
  reason: PauseReason;
  note: string;
}

export function isPauseReason(value: unknown): value is PauseReason {
  return (PAUSE_REASONS as readonly unknown[]).includes(value);
}

export function cleanPauseNote(text: unknown): string {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_PAUSE_NOTE) : '';
}

export function normalisePause(id: unknown, row: Record<string, unknown>): Pause | null {
  if (typeof id !== 'string' || !id || !isDayKey(row.from)) return null;
  const to = isDayKey(row.to) && row.to >= row.from ? row.to : '';
  return { id, from: row.from, to, reason: isPauseReason(row.reason) ? row.reason : 'other', note: cleanPauseNote(row.note) };
}

/** The last day a season covers: its end, or for an open one the cap, whichever is first. */
export function lastDayOf(pause: Pause): DayKey {
  const cap = addDays(pause.from, MAX_PAUSE_DAYS - 1);
  return pause.to ? minDay(pause.to, cap) : cap;
}

/** The season covering `day`, if any. */
export function pauseOn(pauses: Iterable<Pause>, day: DayKey): Pause | null {
  for (const p of pauses) if (p.from <= day && day <= lastDayOf(p)) return p;
  return null;
}

/** The season going on today, or else the next one planned, for the Today card. */
export function currentOrNext(pauses: Iterable<Pause>, today: DayKey): Pause | null {
  let next: Pause | null = null;
  for (const p of pauses) {
    if (p.from <= today && today <= lastDayOf(p)) return p;
    if (p.from > today && (next === null || p.from < next.from)) next = p;
  }
  return next;
}

/** Every paused day up to `upTo`. */
export function pausedDays(pauses: Iterable<Pause>, upTo: DayKey): Set<DayKey> {
  const out = new Set<DayKey>();
  for (const p of pauses) {
    const end = minDay(lastDayOf(p), upTo);
    for (let d = p.from; d <= end; d = addDays(d, 1)) out.add(d);
  }
  return out;
}

/** Rest days for every habit on every paused day, to add to the habits' logs. */
export function pauseRests(habitIds: Iterable<string>, days: ReadonlySet<DayKey>): RestDay[] {
  if (days.size === 0) return [];
  const out: RestDay[] = [];
  for (const habitId of habitIds) for (const day of days) out.push({ habitId, day });
  return out;
}

/** Days into an open season, counting its first day as 1. */
export function dayOfSeason(pause: Pause, today: DayKey): number {
  return daysBetween(pause.from, today) + 1;
}

/** Whether to ask, gently, if it's time to come back: an open season that has run a while. */
export function askToCheckBack(pause: Pause, today: DayKey): boolean {
  return pause.to === '' && pause.from <= today && dayOfSeason(pause, today) > CHECK_BACK_DAYS;
}

/**
 * Where a season that ends `today` should stop: yesterday, so today counts
 * again. A season that hasn't started yet, or started today, simply goes.
 */
export function endingFor(pause: Pause, today: DayKey): { remove: true } | { remove: false; to: DayKey } {
  if (pause.from >= today) return { remove: true };
  const to = addDays(today, -1);
  return { remove: false, to: pause.to && pause.to < to ? pause.to : to };
}

/** Whether a new season from `from` to `to` ('' for open) would overlap one already kept. */
export function overlaps(pauses: Iterable<Pause>, from: DayKey, to: DayKey | ''): boolean {
  const end = to || addDays(from, MAX_PAUSE_DAYS - 1);
  for (const p of pauses) if (p.from <= end && from <= lastDayOf(p)) return true;
  return false;
}
