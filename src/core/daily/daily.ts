/**
 * The daily one thing (The ONE Thing): each morning, pick the one task that
 * would make the day a good one. It can be tagged as the day's frog (Eat
 * That Frog): the hardest task, best done first.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';

export const MAX_DAILY_LENGTH = 120;
/** How many days back an unfinished one thing is still offered to carry over. */
export const CARRY_OVER_DAYS = 3;

export interface DailyOne {
  /** The day it is for, which is also its row id. */
  day: DayKey;
  text: string;
  /** The hardest task of the day, to do first. */
  frog: boolean;
  /** When it was marked done, in milliseconds, or 0 while it is open. */
  doneAt: number;
}

/** Reads a stored row, or null when it can't be one. */
export function normaliseDaily(day: unknown, value: Record<string, unknown>): DailyOne | null {
  if (!isDayKey(day)) return null;
  const text = typeof value.text === 'string' ? value.text.trim().slice(0, MAX_DAILY_LENGTH) : '';
  if (!text) return null;
  const doneAt = typeof value.doneAt === 'number' && Number.isFinite(value.doneAt) && value.doneAt > 0 ? value.doneAt : 0;
  return { day, text, frog: value.frog === true, doneAt };
}

/** Trims and shortens what was typed. */
export function cleanDailyText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_DAILY_LENGTH);
}

/** The newest one thing from the last few days that wasn't done, to offer again today. */
export function carryOver(list: Iterable<DailyOne>, today: DayKey): DailyOne | null {
  let best: DailyOne | null = null;
  for (const item of list) {
    if (item.doneAt > 0 || item.day >= today) continue;
    if (daysBetween(item.day, today) > CARRY_OVER_DAYS) continue;
    if (!best || item.day > best.day) best = item;
  }
  return best;
}

export interface DailyStats {
  /** Days in the last 7, today included, with a one thing done. */
  doneThisWeek: number;
  /** Days in the last 7 with a one thing picked. */
  pickedThisWeek: number;
  /** Days in a row, ending today or yesterday, with the one thing done. */
  run: number;
  /** Frogs done in the last 7 days. */
  frogsThisWeek: number;
}

export function dailyStats(list: Iterable<DailyOne>, today: DayKey): DailyStats {
  const byDay = new Map<DayKey, DailyOne>();
  for (const item of list) if (item.day <= today) byDay.set(item.day, item);
  let doneThisWeek = 0;
  let pickedThisWeek = 0;
  let frogsThisWeek = 0;
  for (let i = 0; i < 7; i++) {
    const item = byDay.get(addDays(today, -i));
    if (!item) continue;
    pickedThisWeek += 1;
    if (item.doneAt > 0) {
      doneThisWeek += 1;
      if (item.frog) frogsThisWeek += 1;
    }
  }
  // Today not being done yet doesn't break the run.
  let day = byDay.get(today)?.doneAt ? today : addDays(today, -1);
  let run = 0;
  while ((byDay.get(day)?.doneAt ?? 0) > 0) {
    run += 1;
    day = addDays(day, -1);
  }
  return { doneThisWeek, pickedThisWeek, run, frogsThisWeek };
}
