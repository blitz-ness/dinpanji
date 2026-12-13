/**
 * A dopamine reset (Dopamine Detox by Thibaut Meurisse, Dopamine Nation by
 * Anna Lembke). You pick the easy pleasures to pause, for one day, a week or
 * the thirty days Lembke suggests, and one barrier that makes each harder to
 * reach (her "self-binding"). Each day you say how strong the pull was, 1 to
 * 5. The pull is usually worst in the first days and fades after two weeks,
 * so the app shows the curve to make the hard start easier to sit through.
 *
 * Nothing watches the phone. A reset is a promise you make and track.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';
import type { Note } from '../notes/notes';

export const RESET_STIMULI = ['social', 'video', 'games', 'sweets', 'shopping', 'news'] as const;
export type Stimulus = (typeof RESET_STIMULI)[number];

export const RESET_LENGTHS = [1, 7, 30] as const;
export type ResetLength = (typeof RESET_LENGTHS)[number];

export const MAX_BARRIER = 200;

export interface Reset {
  id: string;
  from: DayKey;
  days: ResetLength;
  stimuli: Stimulus[];
  /** What makes it harder to reach: the app deleted, the sweets out of the house. */
  barrier: string;
  /** Ended early on this day, or '' when it ran or runs its length. */
  stopped: DayKey | '';
}

export const isStimulus = (v: unknown): v is Stimulus => (RESET_STIMULI as readonly unknown[]).includes(v);
export const isResetLength = (v: unknown): v is ResetLength => (RESET_LENGTHS as readonly unknown[]).includes(v);

export function cleanBarrier(text: unknown): string {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_BARRIER) : '';
}

/** Stored as "social,video"; kept in the list's order, each once. */
export function parseStimuli(value: unknown): Stimulus[] {
  const raw = typeof value === 'string' ? value.split(',') : Array.isArray(value) ? value : [];
  return RESET_STIMULI.filter((s) => raw.includes(s));
}

export function normaliseReset(id: unknown, row: Record<string, unknown>): Reset | null {
  if (typeof id !== 'string' || !id || !isDayKey(row.from) || !isResetLength(row.days)) return null;
  const stimuli = parseStimuli(row.stimuli);
  if (stimuli.length === 0) return null;
  const stopped = isDayKey(row.stopped) && row.stopped >= row.from ? row.stopped : '';
  return { id, from: row.from, days: row.days, stimuli, barrier: cleanBarrier(row.barrier), stopped };
}

/** The last day of the reset, inclusive. */
export function lastDay(r: Reset): DayKey {
  const planned = addDays(r.from, r.days - 1);
  return r.stopped && r.stopped < planned ? r.stopped : planned;
}

/** The reset running on a day, if any; the newest wins. */
export function resetOn(resets: Reset[], day: DayKey): Reset | null {
  let found: Reset | null = null;
  for (const r of resets) if (r.from <= day && day <= lastDay(r) && (!found || r.from > found.from)) found = r;
  return found;
}

/** Day 1 is the first day. */
export function dayOfReset(r: Reset, day: DayKey): number {
  return daysBetween(r.from, day) + 1;
}

/** The pull on each day of a reset so far: 0 where not said. */
export function cravingCurve(r: Reset, notes: Note[], today: DayKey): number[] {
  const levels = new Map<string, number>();
  for (const n of notes) if (n.kind === 'craving') levels.set(n.day, Number(n.tag));
  const end = lastDay(r) < today ? lastDay(r) : today;
  const out: number[] = [];
  for (let d = r.from; d <= end; d = addDays(d, 1)) out.push(levels.get(d) ?? 0);
  return out;
}

/**
 * Whether the pull has eased: the average of the last three logged days is
 * at least one step below the first three. Needs six logged days.
 */
export function easing(curve: number[]): boolean {
  const logged = curve.filter((n) => n > 0);
  if (logged.length < 6) return false;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return avg(logged.slice(-3)) <= avg(logged.slice(0, 3)) - 1;
}
