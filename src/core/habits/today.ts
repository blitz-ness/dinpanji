import { addDays, daysBetween, type DayKey } from '../dates';
import { completionOn, isDoneOn, logFor, type DayTotal, type HabitLog } from './log';
import { hasFixedDays, isPlannedOn, periodFor } from './schedule';
import { TIMES_OF_DAY, type Habit, type TimeOfDay } from './types';

export interface TodayItem {
  habit: Habit;
  /** Today's total across devices. */
  total: DayTotal | null;
  /** 0 to 1 for today. */
  completion: number;
  done: boolean;
  rest: boolean;
  /** For flexible schedules: completed days in the current period, and how many are needed. */
  period: { done: number; needed: number } | null;
  /** The last planned day was missed: offer the tiny version ("never miss twice"). */
  missedLast: boolean;
}

export interface TodaySection {
  timeOfDay: TimeOfDay;
  items: TodayItem[];
}

export interface TodayView {
  sections: TodaySection[];
  /** Habits not planned today (fixed weekdays) or already met for this period. Still checkable. */
  later: TodayItem[];
  doneCount: number;
  dueCount: number;
}

/** The planned day before `day` for a fixed schedule, within the last 7 days. */
function previousPlannedDay(habit: Habit, day: DayKey): DayKey | null {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(day, -i);
    if (d < habit.startDay) return null;
    if (isPlannedOn(habit.schedule, d)) return d;
  }
  return null;
}

export function todayItem(habit: Habit, log: HabitLog, today: DayKey, weekStart: number): TodayItem {
  const completion = completionOn(habit, log, today);
  const done = completion >= 1;
  const rest = log.rests.has(today);

  let period: TodayItem['period'] = null;
  const p = periodFor(habit.schedule, today, weekStart, habit.startDay);
  if (p) {
    let count = 0;
    for (let d = p.start; d <= p.end && d <= today; d = addDays(d, 1)) {
      if (isDoneOn(habit, log, d)) count++;
    }
    period = { done: count, needed: p.needed };
  }

  let missedLast = false;
  if (!done && !rest && hasFixedDays(habit.schedule) && isPlannedOn(habit.schedule, today)) {
    const prev = previousPlannedDay(habit, today);
    missedLast = prev !== null && !log.rests.has(prev) && !isDoneOn(habit, log, prev);
  }

  return { habit, total: log.totals.get(today) ?? null, completion, done, rest, period, missedLast };
}

/** The habit's first reminder of the day, or a time after any other when it has none. */
function firstTime(item: TodayItem): string {
  return item.habit.reminders.reduce((first, time) => (time < first ? time : first), '99:99');
}

function byTime(a: TodayItem, b: TodayItem): number {
  const x = firstTime(a);
  const y = firstTime(b);
  return x < y ? -1 : x > y ? 1 : a.habit.order - b.habit.order || a.habit.name.localeCompare(b.habit.name);
}

/**
 * Builds the Today screen: active habits grouped by time of day, earliest reminder first, with habits
 * that are not planned today, or already met for the week or month, kept in a
 * separate "later" list so the main list stays short.
 */
export function buildToday(habits: Habit[], logs: Map<string, HabitLog>, today: DayKey, weekStart: number): TodayView {
  const grouped = new Map<TimeOfDay, TodayItem[]>(TIMES_OF_DAY.map((t) => [t, []]));
  const later: TodayItem[] = [];
  let doneCount = 0;
  let dueCount = 0;

  for (const habit of habits) {
    if (habit.archived || daysBetween(habit.startDay, today) < 0) continue;
    const item = todayItem(habit, logFor(logs, habit.id), today, weekStart);
    const notPlanned = !isPlannedOn(habit.schedule, today);
    const periodMet = item.period !== null && !item.done && item.period.done >= item.period.needed;
    if ((notPlanned || periodMet || item.rest) && !item.done) {
      later.push(item);
      continue;
    }
    dueCount++;
    if (item.done) doneCount++;
    grouped.get(habit.timeOfDay)!.push(item);
  }

  const sections = TIMES_OF_DAY.map((timeOfDay) => ({
    timeOfDay,
    items: grouped.get(timeOfDay)!.sort(byTime),
  })).filter((s) => s.items.length > 0);

  return { sections, later: later.sort(byTime), doneCount, dueCount };
}
