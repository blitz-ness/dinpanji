/** What a file holds, and leaving out what the person doesn't want, before anything is saved. */
import type { DayKey } from '../dates';
import type { Habit } from '../habits/types';
import type { ImportedHabit, ImportPlan } from './types';

export interface FoundHabit {
  name: string;
  /** Days up to today. */
  days: number;
  first: DayKey | null;
  last: DayKey | null;
}

/** Each habit in the file with its days, in the file's order. Days after today are never imported, so they don't count. */
export function foundHabits(plan: ImportPlan, today: DayKey): FoundHabit[] {
  const found = new Map<string, FoundHabit>(plan.habits.map((h) => [h.name, { name: h.name, days: 0, first: null, last: null }]));
  for (const { habit, day } of plan.days) {
    const entry = found.get(habit);
    if (!entry || day > today) continue;
    entry.days += 1;
    if (entry.first === null || day < entry.first) entry.first = day;
    if (entry.last === null || day > entry.last) entry.last = day;
  }
  return [...found.values()];
}

export const OTHER_KINDS = ['checks', 'goals', 'tasks', 'moves', 'mind', 'books', 'money', 'people', 'notes', 'focus'] as const;
export type OtherKind = (typeof OTHER_KINDS)[number];

/** Everything in the file that belongs to no habit, counted by kind. Kinds with nothing are left out. */
export function foundOthers(plan: ImportPlan): { kind: OtherKind; count: number }[] {
  const counts: Record<OtherKind, number> = {
    checks: plan.dayLogs.length,
    goals: plan.lifeAreas.length + plan.aims.length + plan.reviews.length,
    tasks: plan.planItems.length + plan.dailies.length,
    moves: plan.moves.length + plan.bodyRests.length,
    mind: plan.attention.length + plan.distractions.length + plan.reflections.length + plan.undone.length,
    books: plan.books.length + plan.highlights.length + plan.readDays.length,
    money: plan.moneyMonths.length,
    people: plan.people.length + plan.contacts.length,
    notes: plan.notes.length + plan.resets.length + plan.pauses.length,
    focus: plan.focus.filter((f) => !f.habit).length,
  };
  return OTHER_KINDS.filter((kind) => counts[kind] > 0).map((kind) => ({ kind, count: counts[kind] }));
}

/** The plan with only the chosen habits (names as in the plan) and, unless `others` is off, what belongs to no habit. */
export function choosePlan(plan: ImportPlan, chosen: ReadonlySet<string>, others: boolean): ImportPlan {
  const picked = <T extends { habit: string }>(items: T[]) => items.filter((item) => chosen.has(item.habit));
  const habitsOnly: ImportPlan = {
    ...plan,
    habits: plan.habits.filter((h) => chosen.has(h.name)),
    days: picked(plan.days),
    rests: picked(plan.rests),
    urges: picked(plan.urges),
    habitAreas: picked(plan.habitAreas),
    focus: plan.focus.filter((f) => (f.habit ? chosen.has(f.habit) : others)),
  };
  if (others) return habitsOnly;
  return {
    ...habitsOnly,
    reviews: [],
    dailies: [],
    dayLogs: [],
    lifeAreas: [],
    aims: [],
    habitAreas: [],
    planItems: [],
    moves: [],
    bodyRests: [],
    attention: [],
    distractions: [],
    reflections: [],
    undone: [],
    birthYear: 0,
    vo2Goal: 0,
    moneyMonths: [],
    books: [],
    highlights: [],
    readDays: [],
    pauses: [],
    people: [],
    contacts: [],
    notes: [],
    resets: [],
  };
}

const measured = (h: ImportedHabit | Habit) => h.kind === 'count' || h.kind === 'minutes';
const unitOf = (h: ImportedHabit | Habit) => (h.kind === 'minutes' ? 'min' : h.unit.trim().toLowerCase());

/**
 * A day's amount in the measure of the habit it joins. Glasses can't be turned into minutes, so when the measures
 * differ the share of the target is kept: a day done there is a day done here, and half done stays half done.
 */
export function fitAmount(day: { amount: number; tiny: boolean }, from: ImportedHabit, to: Habit): { amount: number; tiny: boolean } {
  const share = day.amount / Math.max(1, from.target);
  if (!measured(to)) {
    const done = share >= 1;
    return { amount: done ? 1 : 0, tiny: day.tiny || (!done && day.amount > 0 && to.kind === 'check') };
  }
  const same = measured(from) && (unitOf(from) === unitOf(to) || !unitOf(from) || !unitOf(to));
  return same ? day : { amount: Math.round(share * Math.max(1, to.target) * 100) / 100, tiny: day.tiny };
}
