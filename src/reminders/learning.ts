/**
 * The glue between the habits and the reminder learner in core/reminders:
 * what happened on a day, the context for today's choice, the reminder time
 * and wording to schedule, and the learner's state, which stays on this
 * phone because it describes this phone's reminders.
 */
import { addDays, weekday, type DayKey } from '@/core/dates';
import { parseReminderTime } from '@/core/habits/habit';
import { isDoneOn, type HabitLog } from '@/core/habits/log';
import type { CheckIn, Habit } from '@/core/habits/types';
import {
  chooseToday,
  forgetMissing,
  latestPick,
  parseLearnState,
  settle,
  type DayFacts,
  type LearnContext,
  type LearnState,
  type Random,
  type WordArm,
} from '@/core/reminders/learn';
import { getLocal, removeLocal, setLocal } from '@/store/local';

const KEY = 'reminderLearning';

export function loadLearning(): LearnState {
  return parseLearnState(getLocal(KEY));
}

export function saveLearning(state: LearnState): void {
  setLocal(KEY, JSON.stringify(state));
}

/** Forgets everything learned; reminders go back to the set times. */
export function resetLearning(): void {
  removeLocal(KEY);
}

function toMinute(time: string): number {
  const { hour, minute } = parseReminderTime(time);
  return hour * 60 + minute;
}

function toTime(minutes: number): string {
  const m = Math.min(23 * 60 + 59, Math.max(0, minutes));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** True when a reminder for this habit fires on this day. */
export function remindsOn(habit: Habit, day: DayKey): boolean {
  if (habit.archived || habit.reminders.length === 0 || day < habit.startDay) return false;
  return habit.schedule.type !== 'weekdays' || habit.schedule.days.includes(weekday(day));
}

/** The earliest check-in minute per habit and day, from every device. */
export function firstCheckIns(checkIns: readonly CheckIn[], from: DayKey): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of checkIns) {
    if (c.amount <= 0 || c.at <= 0 || c.day < from) continue;
    const d = new Date(c.at);
    const minute = d.getHours() * 60 + d.getMinutes();
    const key = `${c.habitId}|${c.day}`;
    const prev = out.get(key);
    if (prev === undefined || minute < prev) out.set(key, minute);
  }
  return out;
}

export function factsFor(habit: Habit, log: HabitLog, paused: ReadonlySet<DayKey>, first: Map<string, number>) {
  return (day: DayKey): DayFacts => ({
    fires: remindsOn(habit, day),
    skip: paused.has(day) || log.rests.has(day),
    done: isDoneOn(habit, log, day),
    doneAt: first.get(`${habit.id}|${day}`) ?? null,
  });
}

/** Whether the habit was kept on the last day it was reminded before today. */
export function contextFor(habit: Habit, log: HabitLog, paused: ReadonlySet<DayKey>, today: DayKey): LearnContext {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(today, -i);
    if (day < habit.startDay) return 'kept';
    if (!remindsOn(habit, day)) continue;
    if (paused.has(day) || log.rests.has(day)) return 'kept';
    return isDoneOn(habit, log, day) ? 'kept' : 'missed';
  }
  return 'kept';
}

/**
 * Counts yesterday's results and makes today's choice for every habit with a
 * reminder. Returns the same object when nothing changed.
 */
export function updateLearning(
  state: LearnState,
  habits: readonly Habit[],
  logs: Map<string, HabitLog>,
  checkIns: readonly CheckIn[],
  paused: ReadonlySet<DayKey>,
  today: DayKey,
  nowMinute: number,
  random: Random,
): LearnState {
  let next = forgetMissing(state, new Set(habits.map((h) => h.id)));
  const first = firstCheckIns(checkIns, addDays(today, -15));
  const empty: HabitLog = { totals: new Map(), rests: new Set() };
  for (const habit of habits) {
    if (habit.archived || habit.reminders.length === 0) continue;
    const log = logs.get(habit.id) ?? empty;
    const base = toMinute(habit.reminders[0]!);
    next = settle(next, habit.id, base, today, factsFor(habit, log, paused, first));
    const parts = { cue: habit.cue, identity: habit.identity, reason: habit.reason };
    next = chooseToday(next, habit.id, parts, contextFor(habit, log, paused, today), base, today, nowMinute, random);
  }
  return next;
}

/** The habit with its reminders moved by the current choice, and the wording to use. */
export function learnedReminder(habit: Habit, state: LearnState): { habit: Habit; word: WordArm | null } {
  const pick = latestPick(state.habits[habit.id]);
  if (!pick) return { habit, word: null };
  const reminders = habit.reminders.map((r) => toTime(toMinute(r) + pick.offset));
  return { habit: { ...habit, reminders }, word: pick.word };
}
