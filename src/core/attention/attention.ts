/**
 * Attention: a daily intention for phone time, an offline block, and a quick
 * note of what you were avoiding when you reached for a distraction
 * (Indistractable, Digital Minimalism, Stolen Focus). Nothing here watches
 * the phone; you say what you meant and how it went.
 */
import { addDays, isDayKey, type DayKey } from '../dates';

export const MAX_NOTE_LENGTH = 120;
export const PHONE_LIMITS = { min: 15, max: 480, step: 15, default: 60 } as const;
export const OFFLINE = { minMinutes: 15, maxMinutes: 600, step: 15, defaultMinutes: 60, defaultStart: 20 * 60 } as const;

/** What was going on inside when the pull came, from Indistractable's internal triggers. */
export const TRIGGERS = ['bored', 'stressed', 'tired', 'lonely', 'stuck', 'other'] as const;
export type Trigger = (typeof TRIGGERS)[number];

/** 0: not said yet, 1: kept to it, 2: went over. */
export type Kept = 0 | 1 | 2;

export interface AttentionDay {
  day: DayKey;
  /** The phone-time intention in minutes, or 0 when none was set. */
  phoneLimit: number;
  kept: Kept;
  /** Minutes after midnight, or -1 for no offline block. */
  offlineStart: number;
  offlineMinutes: number;
}

export interface Distraction {
  id: string;
  day: DayKey;
  at: number;
  trigger: Trigger;
  text: string;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

export function cleanNote(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE_LENGTH);
}

export function cleanPhoneLimit(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return clamp(Math.round(value / PHONE_LIMITS.step) * PHONE_LIMITS.step, PHONE_LIMITS.min, PHONE_LIMITS.max);
}

export function cleanOfflineStart(value: number): number {
  if (!Number.isFinite(value) || value < 0) return -1;
  return clamp(Math.round(value / 15) * 15, 0, 24 * 60 - 15);
}

export function cleanOfflineMinutes(value: number): number {
  if (!Number.isFinite(value)) return OFFLINE.defaultMinutes;
  return clamp(Math.round(value / OFFLINE.step) * OFFLINE.step, OFFLINE.minMinutes, OFFLINE.maxMinutes);
}

export function isTrigger(value: unknown): value is Trigger {
  return (TRIGGERS as readonly unknown[]).includes(value);
}

export function normaliseAttentionDay(day: unknown, row: Record<string, unknown>): AttentionDay | null {
  if (!isDayKey(day)) return null;
  const phoneLimit = cleanPhoneLimit(num(row.phoneLimit));
  const kept = row.kept === 1 || row.kept === 2 ? row.kept : 0;
  const offlineStart = cleanOfflineStart(num(row.offlineStart));
  const offlineMinutes = cleanOfflineMinutes(num(row.offlineMinutes));
  if (phoneLimit === 0 && kept === 0 && offlineStart < 0) return null;
  return { day, phoneLimit, kept, offlineStart, offlineMinutes };
}

export function normaliseDistraction(id: unknown, row: Record<string, unknown>): Distraction | null {
  if (typeof id !== 'string' || !id || !isDayKey(row.day) || !isTrigger(row.trigger)) return null;
  const at = num(row.at);
  return { id, day: row.day, at: at > 0 ? at : 0, trigger: row.trigger, text: typeof row.text === 'string' ? cleanNote(row.text) : '' };
}

/**
 * Minutes left in today's offline block at `minute` after midnight, or null
 * when the block hasn't started, has ended or there is none.
 */
export function offlineLeft(day: AttentionDay | undefined, minute: number): number | null {
  if (!day || day.offlineStart < 0) return null;
  const end = day.offlineStart + day.offlineMinutes;
  return minute >= day.offlineStart && minute < end ? end - minute : null;
}

/** Of the last seven days with a phone-time intention and an answer, how many were kept. */
export function weekKept(days: Iterable<AttentionDay>, today: DayKey): { answered: number; kept: number } {
  const from = addDays(today, -6);
  let answered = 0;
  let kept = 0;
  for (const d of days) {
    if (d.day < from || d.day > today || d.phoneLimit === 0 || d.kept === 0) continue;
    answered += 1;
    if (d.kept === 1) kept += 1;
  }
  return { answered, kept };
}

/** What set distractions off in the last 30 days, most common first. */
export function triggerCounts(list: Iterable<Distraction>, today: DayKey): { trigger: Trigger; count: number }[] {
  const from = addDays(today, -29);
  const tally = new Map<Trigger, number>();
  for (const d of list) if (d.day >= from && d.day <= today) tally.set(d.trigger, (tally.get(d.trigger) ?? 0) + 1);
  return [...tally]
    .map(([trigger, count]) => ({ trigger, count }))
    .sort((a, b) => b.count - a.count || TRIGGERS.indexOf(a.trigger) - TRIGGERS.indexOf(b.trigger));
}

/** Days the pet counts toward its calm trait: days you kept your phone intention. */
export function attentionTraitDays(days: Iterable<AttentionDay>, upTo: DayKey): number {
  let n = 0;
  for (const d of days) if (d.day <= upTo && d.kept === 1) n += 1;
  return n;
}
