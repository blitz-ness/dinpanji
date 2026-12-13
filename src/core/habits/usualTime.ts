/**
 * When a habit actually gets done. From the times of recent check-ins the app
 * can offer to move a reminder to just before then, so reminders follow the
 * person's real day instead of the time first guessed.
 */
import { addDays, type DayKey } from '../dates';
import type { CheckIn } from './types';

/** Check-ins needed before a usual time is worth trusting. */
export const MIN_CHECKINS = 5;
/** How far back to look. */
export const LOOK_BACK_DAYS = 21;
/** A reminder this close to the suggestion is left alone. */
export const CLOSE_ENOUGH_MINUTES = 30;
/** The suggested reminder comes this long before the usual time. */
export const LEAD_MINUTES = 10;

function minuteOfDay(at: number): number {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes();
}

function hhmm(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * The median local time of this habit's check-ins over the last three weeks,
 * one per day (the earliest), when there are enough of them. Null otherwise.
 */
export function usualTime(checkIns: readonly CheckIn[], habitId: string, today: DayKey): string | null {
  const from = addDays(today, -LOOK_BACK_DAYS);
  const firstOfDay = new Map<DayKey, number>();
  for (const c of checkIns) {
    if (c.habitId !== habitId || c.amount <= 0 || c.at <= 0 || c.day < from || c.day > today) continue;
    const m = minuteOfDay(c.at);
    const prev = firstOfDay.get(c.day);
    if (prev === undefined || m < prev) firstOfDay.set(c.day, m);
  }
  if (firstOfDay.size < MIN_CHECKINS) return null;
  const sorted = [...firstOfDay.values()].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
  return hhmm(median);
}

/**
 * The reminder to offer: ten minutes before the usual time, on a five-minute
 * step. Null when there's no usual time yet or the current first reminder is
 * already close to it.
 */
export function suggestedReminder(usual: string | null, reminders: readonly string[]): string | null {
  if (!usual) return null;
  const [h, m] = usual.split(':').map(Number);
  const target = Math.floor(((h ?? 0) * 60 + (m ?? 0) - LEAD_MINUTES) / 5) * 5;
  const first = reminders[0];
  if (first) {
    const [fh, fm] = first.split(':').map(Number);
    const diff = Math.abs((fh ?? 0) * 60 + (fm ?? 0) - target);
    if (Math.min(diff, 1440 - diff) < CLOSE_ENOUGH_MINUTES) return null;
  }
  return hhmm(target);
}
