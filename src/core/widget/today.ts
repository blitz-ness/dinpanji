/**
 * The Today widget's data, kept as plain values so the widget's own small
 * JavaScript runtime can draw it and update it on a tap without the app.
 *
 * A tap in the widget only marks the habit in the widget and adds a
 * `WidgetTap` to its props. The app turns those taps into check-ins the next
 * time it runs (see ADR 10), so a tap is never lost while the app is closed.
 */
import type { CheckInChange } from '../habits/checkin';
import type { DayTotal } from '../habits/log';
import type { TodayView } from '../habits/today';
import type { Habit, HabitKind } from '../habits/types';
import { isDayKey, type DayKey } from '../dates';

/** Must match the widget's `name` in app.json. */
export const WIDGET_NAME = 'DinpanjiToday';
/** A 4×2 widget has room for about this many rows. */
export const MAX_WIDGET_ITEMS = 6;
/** Taps the widget keeps while the app is closed; older ones are dropped first. */
export const MAX_WIDGET_TAPS = 200;

export interface WidgetItem {
  id: string;
  /** Emoji and name. */
  label: string;
  kind: HabitKind;
  amount: number;
  target: number;
  done: boolean;
}

export interface WidgetTap {
  id: string;
  day: DayKey;
  /** Milliseconds since 1970, from the widget's clock. */
  at: number;
}

/** Text in the person's language, ready to show; the widget cannot look anything up. */
export interface WidgetText {
  title: string;
  allDone: string;
  empty: string;
  stale: string;
  /** "+2 more", or empty. */
  more: string;
  /** Ten digits to show numbers with, such as "০১২৩৪৫৬৭৮৯"; empty for 0 to 9. */
  digits: string;
}

export interface WidgetProps extends WidgetText {
  day: DayKey;
  items: WidgetItem[];
  taps: WidgetTap[];
}

/** The habits still planned for today, in Today's order, at most `MAX_WIDGET_ITEMS`. */
export function buildWidgetProps(view: TodayView, day: DayKey, text: Omit<WidgetText, 'more'>, more: (n: number) => string): WidgetProps {
  const all = view.sections.flatMap((s) => s.items).filter((item) => !item.rest);
  const shown = all.slice(0, MAX_WIDGET_ITEMS);
  const hidden = all.length - shown.length;
  return {
    ...text,
    more: hidden > 0 ? more(hidden) : '',
    day,
    taps: [],
    items: shown.map((item) => ({
      id: item.habit.id,
      label: `${item.habit.emoji} ${item.habit.name}`.trim(),
      kind: item.habit.kind,
      amount: item.total?.tiny ? Math.max(1, item.habit.target) : (item.total?.amount ?? 0),
      target: Math.max(1, item.habit.target),
      done: item.done,
    })),
  };
}

/**
 * What one widget tap does. Unlike a tap on Today it never undoes anything,
 * because a widget is easy to brush by accident: done-or-not and timed
 * habits are marked done, counted habits get one more.
 */
export function widgetChange(habit: Habit, total: DayTotal | null): CheckInChange | null {
  const amount = total?.amount ?? 0;
  const target = Math.max(1, habit.target);
  const done = total !== null && (total.tiny || amount >= target);
  switch (habit.kind) {
    case 'count':
      return { type: 'add', amount: 1 };
    case 'check':
    case 'avoid':
      return done ? null : { type: 'add', amount: 1 };
    case 'minutes':
      return done ? null : { type: 'add', amount: target - amount };
  }
}

/** Reads the taps out of whatever the widget stored, keeping only well-formed ones. */
export function readTaps(props: unknown): WidgetTap[] {
  if (!props || typeof props !== 'object') return [];
  const taps = (props as { taps?: unknown }).taps;
  if (!Array.isArray(taps)) return [];
  const out: WidgetTap[] = [];
  for (const tap of taps) {
    if (!tap || typeof tap !== 'object') continue;
    const { id, day, at } = tap as Record<string, unknown>;
    if (typeof id === 'string' && id && typeof day === 'string' && isDayKey(day) && typeof at === 'number' && Number.isFinite(at)) {
      out.push({ id, day, at });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export interface PlannedCheckIn {
  habitId: string;
  day: DayKey;
  change: CheckInChange;
}

/**
 * Turns taps newer than `appliedUntil` into check-ins, in the order they
 * happened. `totalFor` gives the stored total; the plan adds its own earlier
 * steps on top, so two taps on a counted habit add two.
 */
export function planTaps(
  taps: WidgetTap[],
  appliedUntil: number,
  habits: Habit[],
  totalFor: (habitId: string, day: DayKey) => DayTotal | null,
): { checkIns: PlannedCheckIn[]; appliedUntil: number } {
  const byId = new Map(habits.map((h) => [h.id, h]));
  const running = new Map<string, DayTotal | null>();
  const checkIns: PlannedCheckIn[] = [];
  let until = appliedUntil;
  for (const tap of taps) {
    if (tap.at <= appliedUntil) continue;
    until = Math.max(until, tap.at);
    const habit = byId.get(tap.id);
    if (!habit || habit.archived) continue;
    const key = `${tap.id}|${tap.day}`;
    const total = running.has(key) ? (running.get(key) ?? null) : totalFor(tap.id, tap.day);
    const change = widgetChange(habit, total);
    if (!change) continue;
    checkIns.push({ habitId: tap.id, day: tap.day, change });
    if (change.type === 'add') running.set(key, { amount: (total?.amount ?? 0) + change.amount, tiny: total?.tiny ?? false, at: tap.at });
  }
  return { checkIns, appliedUntil: until };
}
