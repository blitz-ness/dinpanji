/**
 * Collects habits and daily totals while a file is read. Names are tidied and
 * matched without regard to case, and several rows for the same habit on the
 * same day add up, as check-ins from several devices do.
 */
import type { DayKey } from '../dates';
import { MAX_NAME_LENGTH } from '../habits/habit';
import type { HabitKind } from '../habits/types';
import type { ImportedHabit, ImportPlan, ImportSource } from './types';

export function tidyName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim();
}

export function nameKey(name: string): string {
  return tidyName(name).toLowerCase();
}

export interface HabitInfo {
  kind?: HabitKind;
  target?: number;
  unit?: string;
  archived?: boolean;
  details?: Record<string, unknown>;
}

interface Entry {
  name: string;
  info: HabitInfo;
  days: Map<DayKey, { amount: number; tiny: boolean }>;
  rests: Set<DayKey>;
}

export class PlanBuilder {
  private readonly entries = new Map<string, Entry>();
  skippedRows = 0;

  /** Adds a habit, or fills in what is known about one already seen. Returns its tidy name, or null. */
  habit(rawName: string, info: HabitInfo = {}): string | null {
    const name = tidyName(rawName);
    if (!name) return null;
    const k = name.toLowerCase();
    const found = this.entries.get(k);
    if (found) {
      found.info = { ...found.info, ...Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined)) };
      return found.name;
    }
    this.entries.set(k, { name, info, days: new Map(), rests: new Set() });
    return name;
  }

  get habitCount(): number {
    return this.entries.size;
  }

  info(name: string): HabitInfo | undefined {
    return this.entries.get(name.toLowerCase())?.info;
  }

  amount(name: string, day: DayKey, amount: number, tiny = false): void {
    const entry = this.entries.get(name.toLowerCase());
    if (!entry || !Number.isFinite(amount) || (amount <= 0 && !tiny)) return;
    const now = entry.days.get(day);
    entry.days.set(day, { amount: (now?.amount ?? 0) + Math.max(0, amount), tiny: (now?.tiny ?? false) || tiny });
  }

  rest(name: string, day: DayKey): void {
    this.entries.get(name.toLowerCase())?.rests.add(day);
  }

  /** The amounts seen for a habit, for working out its kind and target. */
  amounts(name: string): number[] {
    return [...(this.entries.get(name.toLowerCase())?.days.values() ?? [])].map((d) => d.amount);
  }

  /** Multiplies every amount of a habit, as when hours become minutes. */
  scale(name: string, factor: number): void {
    const entry = this.entries.get(name.toLowerCase());
    if (!entry) return;
    for (const [day, total] of entry.days) entry.days.set(day, { ...total, amount: total.amount * factor });
  }

  build(source: ImportSource): ImportPlan {
    const plan: ImportPlan = {
      source,
      habits: [],
      days: [],
      rests: [],
      reviews: [],
      focus: [],
      urges: [],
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
      skippedRows: this.skippedRows,
    };
    for (const entry of this.entries.values()) {
      const kind = entry.info.kind ?? 'check';
      const habit: ImportedHabit = {
        name: entry.name,
        kind,
        target: kind === 'count' || kind === 'minutes' ? Math.max(1, Math.round(entry.info.target ?? 1)) : 1,
        unit: kind === 'count' ? (entry.info.unit ?? '') : '',
        archived: entry.info.archived ?? false,
      };
      if (entry.info.details) habit.details = entry.info.details;
      plan.habits.push(habit);
      for (const [day, total] of entry.days) {
        const amount = kind === 'check' || kind === 'avoid' ? (total.amount > 0 ? 1 : 0) : Math.round(total.amount * 100) / 100;
        plan.days.push({ habit: entry.name, day, amount, tiny: total.tiny });
      }
      for (const day of entry.rests) plan.rests.push({ habit: entry.name, day });
    }
    plan.days.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    plan.rests.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    return plan;
  }
}

/** The middle of a list of numbers, or undefined for none. */
export function median(values: number[]): number | undefined {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return undefined;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}
