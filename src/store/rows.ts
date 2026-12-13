/**
 * How habits and check-ins are stored as TinyBase rows. Cells hold only
 * strings, numbers and booleans, so lists are kept as JSON text. Reading a
 * row always goes through the core normalisers, so a bad cell from another
 * device or an older version is repaired, never trusted.
 */
import type { Row, Table } from 'tinybase';

import type { DayKey } from '@/core/dates';
import { isDayKey } from '@/core/dates';
import { normaliseDaily, type DailyOne } from '@/core/daily/daily';
import { normaliseDayLog, type DayLog } from '@/core/daylog/daylog';
import { normaliseSession, type FocusSession } from '@/core/focus/focus';
import { normaliseHabit } from '@/core/habits/habit';
import { MAX_ONE_THING_LENGTH, MAX_REVIEW_NOTE_LENGTH, type WeekReview } from '@/core/habits/review';
import type { CheckIn, Habit, RestDay } from '@/core/habits/types';
import { normaliseUrge, type Urge } from '@/core/habits/urges';

export const TABLES = {
  habits: 'habits',
  checkIns: 'checkIns',
  rests: 'rests',
  reviews: 'reviews',
  focus: 'focus',
  urges: 'urges',
  daily: 'daily',
  daylog: 'daylog',
} as const;
export const VALUES = {
  habitLimit: 'habitLimit',
  petName: 'petName',
  petColor: 'petColor',
  petHidden: 'petHidden',
  dayLogOn: 'dayLogOn',
} as const;

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function habitToRow(habit: Omit<Habit, 'id'>): Row {
  return {
    name: habit.name,
    emoji: habit.emoji,
    identity: habit.identity,
    cue: habit.cue,
    place: habit.place,
    tiny: habit.tiny,
    reason: habit.reason,
    steps: JSON.stringify(habit.steps),
    health: habit.health,
    timeOfDay: habit.timeOfDay,
    kind: habit.kind,
    target: habit.target,
    unit: habit.unit,
    schedule: JSON.stringify(habit.schedule),
    reminders: JSON.stringify(habit.reminders),
    startDay: habit.startDay,
    archived: habit.archived,
    order: habit.order,
  };
}

export function rowToHabit(id: string, row: Row, today: DayKey): Habit {
  return normaliseHabit(
    id,
    { ...row, schedule: parseJson(row.schedule), reminders: parseJson(row.reminders), steps: parseJson(row.steps) },
    today,
  );
}

/** All habits with a name, in a stable order. */
export function tableToHabits(table: Table, today: DayKey): Habit[] {
  return Object.entries(table)
    .map(([id, row]) => rowToHabit(id, row, today))
    .filter((h) => h.name.length > 0)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function checkInId(habitId: string, day: DayKey, device: string): string {
  return `${habitId}|${day}|${device}`;
}

export function restId(habitId: string, day: DayKey): string {
  return `${habitId}|${day}`;
}

export function tableToCheckIns(table: Table): CheckIn[] {
  const out: CheckIn[] = [];
  for (const row of Object.values(table)) {
    const { habitId, day, device, amount, tiny, at } = row;
    if (typeof habitId !== 'string' || !isDayKey(day) || typeof device !== 'string') continue;
    out.push({
      habitId,
      day,
      device,
      amount: typeof amount === 'number' && Number.isFinite(amount) ? Math.max(0, amount) : 0,
      tiny: tiny === true,
      at: typeof at === 'number' && Number.isFinite(at) ? at : 0,
    });
  }
  return out;
}

export function tableToRests(table: Table): RestDay[] {
  const out: RestDay[] = [];
  for (const row of Object.values(table)) {
    if (typeof row.habitId === 'string' && isDayKey(row.day)) out.push({ habitId: row.habitId, day: row.day });
  }
  return out;
}

/** Weekly reviews, one row per reviewed week, keyed by the week's first day. */
export function reviewToRow(review: WeekReview): Row {
  return { day: review.day, oneThing: review.oneThing, note: review.note };
}

export function tableToReviews(table: Table): WeekReview[] {
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  const out: WeekReview[] = [];
  for (const [weekStart, row] of Object.entries(table)) {
    if (!isDayKey(weekStart) || !isDayKey(row.day)) continue;
    out.push({
      weekStart,
      day: row.day,
      oneThing: text(row.oneThing, MAX_ONE_THING_LENGTH),
      note: text(row.note, MAX_REVIEW_NOTE_LENGTH),
    });
  }
  return out.sort((a, b) => (a.weekStart < b.weekStart ? -1 : a.weekStart > b.weekStart ? 1 : 0));
}

/** Focus sessions, one row per session, keyed by `${device}|${start}`. */
export function sessionToRow(session: FocusSession): Row {
  return { habitId: session.habitId, day: session.day, start: session.start, minutes: session.minutes, device: session.device };
}

export function tableToSessions(table: Table): FocusSession[] {
  const out: FocusSession[] = [];
  for (const [id, row] of Object.entries(table)) {
    const session = normaliseSession(id, row);
    if (session) out.push(session);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Urges and slips for habits being quit, one row each, keyed by `${device}|${at}`. */
export function urgeToRow(urge: Urge): Row {
  return { habitId: urge.habitId, day: urge.day, at: urge.at, device: urge.device, slipped: urge.slipped, trigger: urge.trigger };
}

export function tableToUrges(table: Table): Urge[] {
  const out: Urge[] = [];
  for (const [id, row] of Object.entries(table)) {
    const urge = normaliseUrge(id, row);
    if (urge) out.push(urge);
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The daily one thing, one row per day, keyed by the day. */
export function dailyToRow(item: DailyOne): Row {
  return { text: item.text, frog: item.frog, doneAt: item.doneAt };
}

export function tableToDailies(table: Table): DailyOne[] {
  const out: DailyOne[] = [];
  for (const [day, row] of Object.entries(table)) {
    const item = normaliseDaily(day, row);
    if (item) out.push(item);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** The daily check-in, one row per day, keyed by the day. Each field is its own cell. */
export function dayLogToRow(log: DayLog): Row {
  return { mood: log.mood, energy: log.energy, sleep: log.sleep, word: log.word };
}

export function tableToDayLogs(table: Table): DayLog[] {
  const out: DayLog[] = [];
  for (const [day, row] of Object.entries(table)) {
    const log = normaliseDayLog(day, row);
    if (log) out.push(log);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}
