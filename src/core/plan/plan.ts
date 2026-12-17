/**
 * Plan the day: a quick-capture inbox (Getting Things Done), today's list with
 * time blocks (Deep Work, Make Time), the frog first (Eat That Frog), and a cap
 * on how much a day can hold (Essentialism, Four Thousand Weeks). Each field
 * is its own cell, so a task edited on two devices merges.
 */
import { addDays, isDayKey, type DayKey } from '../dates';
import type { DailyOne } from '../daily/daily';
import type { FocusSession } from '../focus/focus';

export const MAX_PLAN_TEXT = 120;
export const MIN_ITEM_MINUTES = 5;
export const MAX_ITEM_MINUTES = 480;
export const DEFAULT_ITEM_MINUTES = 30;
export const DEFAULT_DEEP_MINUTES = 90;
export const DEFAULT_CAP_MINUTES = 360;
export const MIN_CAP_MINUTES = 60;
export const MAX_CAP_MINUTES = 720;
/** Start times move in quarter hours, from 05:00 to 23:45. */
export const START_STEP = 15;
export const FIRST_START = 5 * 60;
export const LAST_START = 23 * 60 + 45;
/** How far back an unfinished task is still offered to move to today. */
export const LEFTOVER_DAYS = 7;
/** Focus sessions needed before the best hour is worked out from them. */
export const MIN_SESSIONS_FOR_HOUR = 5;
export const DEFAULT_BEST_HOUR = 9;

export interface PlanItem {
  id: string;
  text: string;
  /** The day it is planned for, or '' while it waits in the inbox. */
  day: DayKey | '';
  /** Minutes after midnight, or -1 for no set time. */
  start: number;
  /** How long it should take. */
  minutes: number;
  /** A block of deep work, started with the focus timer. */
  deep: boolean;
  /** When it was done, in milliseconds, or 0 while open. */
  doneAt: number;
  /** The life area it serves, or ''. */
  areaId: string;
  createdAt: number;
  /** Both are set together once the task is sorted; a task without them never was. */
  urgent?: boolean;
  important?: boolean;
}

/** The squares of the urgent and important grid (The 7 Habits, Eat That Frog). */
export type Quadrant = 'first' | 'plan' | 'short' | 'drop';

/** The square a task is in, or null when it was never sorted. */
export function quadrantOf(item: PlanItem): Quadrant | null {
  if (item.urgent === undefined && item.important === undefined) return null;
  if (item.important) return item.urgent ? 'first' : 'plan';
  return item.urgent ? 'short' : 'drop';
}

/** Unsorted tasks stand in the middle, so sorting one only ever moves that one. */
const RANK: Record<Quadrant | 'none', number> = { first: 0, plan: 1, none: 2, short: 3, drop: 4 };
const rankOf = (item: PlanItem) => RANK[quadrantOf(item) ?? 'none'];

export function cleanPlanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAN_TEXT);
}

export function cleanItemMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_ITEM_MINUTES;
  return Math.min(MAX_ITEM_MINUTES, Math.max(MIN_ITEM_MINUTES, Math.round(value / 5) * 5));
}

export function cleanStart(value: number): number {
  if (!Number.isFinite(value) || value < 0) return -1;
  const snapped = Math.round(value / START_STEP) * START_STEP;
  return Math.min(LAST_START, Math.max(FIRST_START, snapped));
}

export function cleanCap(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_CAP_MINUTES;
  return Math.min(MAX_CAP_MINUTES, Math.max(MIN_CAP_MINUTES, Math.round(value / 30) * 30));
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function normalisePlanItem(id: unknown, row: Record<string, unknown>): PlanItem | null {
  if (typeof id !== 'string' || !id) return null;
  const text = typeof row.text === 'string' ? cleanPlanText(row.text) : '';
  if (!text) return null;
  const day = isDayKey(row.day) ? row.day : '';
  const doneAt = num(row.doneAt, 0);
  const sorted = typeof row.urgent === 'boolean' || typeof row.important === 'boolean';
  return {
    id,
    text,
    day,
    start: cleanStart(num(row.start, -1)),
    minutes: cleanItemMinutes(num(row.minutes, DEFAULT_ITEM_MINUTES)),
    deep: row.deep === true,
    doneAt: doneAt > 0 ? doneAt : 0,
    areaId: typeof row.areaId === 'string' ? row.areaId : '',
    createdAt: Math.max(0, num(row.createdAt, 0)),
    ...(sorted ? { urgent: row.urgent === true, important: row.important === true } : {}),
  };
}

function byCreated(a: PlanItem, b: PlanItem): number {
  return a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

/** Waiting to be sorted, oldest first. */
export function inboxOf(items: PlanItem[]): PlanItem[] {
  return items.filter((i) => i.day === '' && i.doneAt === 0).sort(byCreated);
}

/** A day's list: timed blocks by start, then the rest, what matters most first and otherwise in the order they were added. */
export function dayList(items: PlanItem[], day: DayKey): PlanItem[] {
  const list = items.filter((i) => i.day === day);
  const timed = list.filter((i) => i.start >= 0).sort((a, b) => a.start - b.start || byCreated(a, b));
  const loose = list.filter((i) => i.start < 0).sort((a, b) => rankOf(a) - rankOf(b) || byCreated(a, b));
  return [...timed, ...loose];
}

/** Unfinished tasks from the last week that could move to today. */
export function leftovers(items: PlanItem[], today: DayKey): PlanItem[] {
  const from = addDays(today, -LEFTOVER_DAYS);
  return items.filter((i) => i.day !== '' && i.day < today && i.day >= from && i.doneAt === 0).sort((a, b) => (a.day < b.day ? -1 : 1));
}

export interface Workload {
  /** Minutes of every task on the day. */
  planned: number;
  /** Minutes of tasks still open. */
  open: number;
  over: boolean;
}

export function workload(items: PlanItem[], day: DayKey, cap: number): Workload {
  let planned = 0;
  let open = 0;
  for (const i of items) {
    if (i.day !== day) continue;
    planned += i.minutes;
    if (i.doneAt === 0) open += i.minutes;
  }
  return { planned, open, over: planned > cap };
}

/** Ids of timed tasks that overlap another on the same list. */
export function clashes(list: PlanItem[]): Set<string> {
  const timed = list.filter((i) => i.start >= 0).sort((a, b) => a.start - b.start);
  const out = new Set<string>();
  for (let i = 0; i < timed.length; i += 1) {
    const a = timed[i] as PlanItem;
    for (let j = i + 1; j < timed.length; j += 1) {
      const b = timed[j] as PlanItem;
      if (b.start >= a.start + a.minutes) break;
      out.add(a.id);
      out.add(b.id);
    }
  }
  return out;
}

/**
 * The hour of the day the person focuses most, from the last 30 days of
 * focus sessions on this device's clock, or null with too few sessions.
 */
export function bestFocusHour(sessions: FocusSession[], today: DayKey, hourOf: (ms: number) => number): number | null {
  const from = addDays(today, -30);
  const minutes = new Map<number, number>();
  let count = 0;
  for (const s of sessions) {
    if (s.day < from || s.day > today) continue;
    count += 1;
    const hour = hourOf(s.start);
    minutes.set(hour, (minutes.get(hour) ?? 0) + s.minutes);
  }
  if (count < MIN_SESSIONS_FOR_HOUR) return null;
  let best: number | null = null;
  let most = 0;
  for (const [hour, m] of [...minutes].sort((a, b) => a[0] - b[0])) {
    if (m > most) {
      best = hour;
      most = m;
    }
  }
  return best;
}

/** The task that is the day's one thing in its own block. One a day, so two devices never make two. */
export function oneBlockId(day: DayKey): string {
  return `one|${day}`;
}

/** The day whose one thing a task is, or null. Moved to another day, it is a task like any other. */
export function oneBlockDay(id: string, day: unknown): DayKey | null {
  return isDayKey(day) && id === oneBlockId(day) ? day : null;
}

/**
 * A block for today's one thing (The ONE Thing: the time is kept first, the rest fits around it): at the best hour, or
 * the next free time once that has passed. Null when it is done, already has one, or the day has no room left for it.
 */
export function blockFor(one: DailyOne | null | undefined, items: PlanItem[], bestHour: number, nowMinutes: number): number | null {
  if (!one || one.doneAt > 0 || items.some((i) => i.id === oneBlockId(one.day))) return null;
  const from = Math.max(bestHour * 60, Math.ceil(nowMinutes / START_STEP) * START_STEP);
  if (from + DEFAULT_DEEP_MINUTES > 24 * 60) return null;
  const list = items.filter((i) => i.day === one.day);
  const start = freeStart(list, from, DEFAULT_DEEP_MINUTES);
  return start + DEFAULT_DEEP_MINUTES > 24 * 60 ? null : start;
}

/** The first free quarter hour at or after `from` that fits `minutes` without a clash. */
export function freeStart(list: PlanItem[], from: number, minutes: number): number {
  const timed = list.filter((i) => i.start >= 0 && i.doneAt === 0);
  for (let start = cleanStart(from); start <= LAST_START; start += START_STEP) {
    const end = start + minutes;
    if (!timed.some((i) => start < i.start + i.minutes && i.start < end)) return start;
  }
  return cleanStart(from);
}
