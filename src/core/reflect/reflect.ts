/**
 * Reflection: one evening question a day, from a rotating set (The Daily
 * Stoic, The Artist's Way, Atomic Habits' reviews), a list of things left
 * undone on purpose (Four Thousand Weeks, Essentialism), and a picture of a
 * life in weeks (Four Thousand Weeks).
 */
import { daysBetween, isDayKey, type DayKey } from '../dates';

export const PROMPT_COUNT = 18;
/** Four weeks of short readings for the morning (the idea of The Daily Stoic, in our own words). */
export const PASSAGE_COUNT = 28;
export const MAX_REFLECTION_LENGTH = 600;
export const MAX_UNDONE_LENGTH = 120;
/** Four thousand weeks is about 77 years; the picture shows 80 years of 52 weeks. */
export const LIFE_YEARS = 80;
export const WEEKS_PER_YEAR = 52;
export const MIN_BIRTH_YEAR = 1900;

const PROMPT_EPOCH = '2026-01-01';

export interface Reflection {
  day: DayKey;
  /** Which question was asked, so a later change in the set doesn't change the meaning. */
  prompt: number;
  text: string;
}

export interface UndoneItem {
  id: string;
  text: string;
  at: number;
}

/** The evening question for a day. The same day gives the same question on every device. */
export function promptFor(day: DayKey): number {
  return turn(day, PROMPT_COUNT);
}

/** The morning's reading, picked the same way. */
export function passageFor(day: DayKey): number {
  return turn(day, PASSAGE_COUNT);
}

/** Wrapped into 0 to `count` - 1 for days before the start too; `+ 0` turns -0 into 0. */
function turn(day: DayKey, count: number): number {
  return (((daysBetween(PROMPT_EPOCH, day) % count) + count) % count) + 0;
}

export function cleanReflection(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_REFLECTION_LENGTH);
}

export function cleanUndone(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_UNDONE_LENGTH);
}

export function normaliseReflection(day: unknown, row: Record<string, unknown>): Reflection | null {
  if (!isDayKey(day) || typeof row.text !== 'string') return null;
  const text = cleanReflection(row.text);
  if (!text) return null;
  const prompt =
    typeof row.prompt === 'number' && Number.isInteger(row.prompt) && row.prompt >= 0 && row.prompt < PROMPT_COUNT
      ? row.prompt
      : promptFor(day);
  return { day, prompt, text };
}

export function normaliseUndone(id: unknown, row: Record<string, unknown>): UndoneItem | null {
  if (typeof id !== 'string' || !id || typeof row.text !== 'string') return null;
  const text = cleanUndone(row.text);
  if (!text) return null;
  const at = typeof row.at === 'number' && Number.isFinite(row.at) && row.at > 0 ? row.at : 0;
  return { id, text, at };
}

export function cleanBirthYear(value: unknown, today: DayKey): number {
  const year = Number(today.slice(0, 4));
  if (typeof value !== 'number' || !Number.isInteger(value) || value < MIN_BIRTH_YEAR || value > year) return 0;
  return value;
}

export interface LifeWeeks {
  lived: number;
  total: number;
  /** Whole years lived, for the grid of years. */
  years: number;
}

/**
 * Weeks lived, counted from the middle of the birth year, since only the year
 * is asked. Null without a birth year.
 */
export function lifeWeeks(birthYear: number, today: DayKey): LifeWeeks | null {
  if (birthYear <= 0) return null;
  const total = LIFE_YEARS * WEEKS_PER_YEAR;
  const lived = Math.max(0, Math.min(total, Math.floor(daysBetween(`${birthYear}-07-01`, today) / 7)));
  return { lived, total, years: Math.floor(lived / WEEKS_PER_YEAR) };
}

/** Days the pet counts toward its learner trait: evenings you answered the question. */
export function reflectTraitDays(list: Iterable<Reflection>, upTo: DayKey): number {
  let n = 0;
  for (const r of list) if (r.day <= upTo) n += 1;
  return n;
}
