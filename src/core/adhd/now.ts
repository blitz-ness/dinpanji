/**
 * Focus support: the pieces that help many people with ADHD start and keep
 * going. One next habit instead of a list, time you can see, and a reward you
 * chose yourself. All pure, so the Today card stays small.
 */
import type { TodayItem, TodayView } from '../habits/today';
import type { TimeOfDay } from '../habits/types';

/** At most this many rewards on the menu, so picking one stays quick. */
export const MAX_REWARDS = 8;
export const MAX_REWARD_LENGTH = 60;
/** The length of the quick start: short enough that saying yes is easy. */
export const QUICK_START_MINUTES = 5;

/** Which part of the day an hour falls in. */
export function partOfDay(hour: number): Exclude<TimeOfDay, 'anytime'> {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const PARTS = ['morning', 'afternoon', 'evening'] as const;

/**
 * The order to offer habits in: the part of the day you're in, then earlier
 * parts you haven't got to, then anytime habits, then later parts.
 */
export function timeOrder(hour: number): TimeOfDay[] {
  const now = PARTS.indexOf(partOfDay(hour));
  const earlier = PARTS.slice(0, now).reverse();
  const later = PARTS.slice(now + 1);
  return [PARTS[now]!, ...earlier, 'anytime', ...later];
}

export interface NextUp {
  item: TodayItem;
  /** Habits still open today, this one included. */
  open: number;
}

/** Habits still open today, in the order to offer them. */
export function openItems(view: TodayView, hour: number): TodayItem[] {
  const rank = new Map(timeOrder(hour).map((t, i) => [t, i]));
  return view.sections
    .slice()
    .sort((a, b) => rank.get(a.timeOfDay)! - rank.get(b.timeOfDay)!)
    .flatMap((s) => s.items.filter((i) => !i.done && !i.rest));
}

/**
 * The one habit to show now. Habits put off with "not now" go to the back of
 * the line, in the order they were put off, so tapping it again cycles.
 */
export function nextUp(view: TodayView, hour: number, skipped: readonly string[]): NextUp | null {
  const open = openItems(view, hour);
  if (open.length === 0) return null;
  const fresh = open.filter((i) => !skipped.includes(i.habit.id));
  const putOff = skipped.map((id) => open.find((i) => i.habit.id === id)).filter((i): i is TodayItem => i !== undefined);
  const item = fresh[0] ?? putOff[0]!;
  return { item, open: open.length };
}

const isOpen = (i: TodayItem) => !i.done && !i.rest;

/**
 * The habit on the planet: the one the person turned to, or the one for now. Once that one is
 * done, the next open one after it in the day takes its place.
 */
export function onPlanet(view: TodayView, hour: number, picked: string | null): NextUp | null {
  const all = view.sections.flatMap((s) => s.items);
  const at = all.findIndex((i) => i.habit.id === picked);
  if (at < 0) return nextUp(view, hour, []);
  const item = [...all.slice(at), ...all.slice(0, at)].find(isOpen);
  return item ? { item, open: all.filter(isOpen).length } : null;
}

/** The open habit before (-1) or after (1) `id` in the day, going round at the ends. */
export function neighbour(view: TodayView, id: string, step: 1 | -1): string {
  const open = view.sections.flatMap((s) => s.items).filter(isOpen);
  const at = open.findIndex((i) => i.habit.id === id);
  return at < 0 ? id : open[(at + step + open.length) % open.length]!.habit.id;
}

/** "Not now": move the habit to the back of the line. */
export function putOff(skipped: readonly string[], id: string): string[] {
  return [...skipped.filter((s) => s !== id), id];
}

/** The reward menu from its saved JSON: trimmed, no blanks or repeats, capped. */
export function parseRewards(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const r of v) {
    if (typeof r !== 'string') continue;
    const text = r.trim().slice(0, MAX_REWARD_LENGTH);
    if (text && !out.includes(text)) out.push(text);
    if (out.length === MAX_REWARDS) break;
  }
  return out;
}

/** Adds a reward, unless it's blank, already there or the menu is full. */
export function addReward(rewards: readonly string[], text: string): string[] {
  const clean = text.trim().slice(0, MAX_REWARD_LENGTH);
  if (!clean || rewards.includes(clean) || rewards.length >= MAX_REWARDS) return [...rewards];
  return [...rewards, clean];
}

/** The reward to offer for a habit today: steady through the day, different across habits and days. */
export function rewardFor(rewards: readonly string[], habitId: string, day: string): string | null {
  if (rewards.length === 0) return null;
  let hash = 0;
  for (const c of habitId + day) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return rewards[hash % rewards.length]!;
}

/**
 * Waking time left before bed, in minutes, and the share of the waking day
 * that's left. Bed may be after midnight. Null outside the waking day.
 */
export function dayLeft(now: number, wake: number, sleep: number): { minutes: number; share: number } | null {
  const end = sleep > wake ? sleep : sleep + 1440;
  const at = now >= wake ? now : now + 1440;
  if (at >= end) return null;
  return { minutes: end - at, share: (end - at) / (end - wake) };
}
