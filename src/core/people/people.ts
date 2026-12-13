/**
 * People (The Good Life, Ikigai's moai, Waldinger and Schulz's "social
 * fitness"): the people who matter to you, how often you'd like to be in
 * touch, and the small acts that keep a tie alive. There is no score for a
 * friendship; the app only notices when someone has gone quiet for longer
 * than you wanted, and whether there is someone you could call at night.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';

export const MAX_PERSON_NAME = 60;
export const MAX_PERSON_NOTE = 200;
export const MAX_PEOPLE = 50;

/** How often you'd like to be in touch, in days; 0 means no nudge. */
export const TOUCH_EVERY = [0, 7, 14, 30, 90] as const;
export type TouchEvery = (typeof TOUCH_EVERY)[number];

export const CONTACT_KINDS = ['met', 'talked', 'wrote', 'helped'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export interface Person {
  id: string;
  name: string;
  every: TouchEvery;
  /** Someone you could call in the middle of the night. */
  close: boolean;
  note: string;
  /** The day they were added, the start of the count before any contact. */
  since: DayKey;
}

export interface Contact {
  id: string;
  personId: string;
  day: DayKey;
  kind: ContactKind;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function cleanPersonName(text: unknown): string {
  return clean(text, MAX_PERSON_NAME);
}

export function cleanPersonNote(text: unknown): string {
  return clean(text, MAX_PERSON_NOTE);
}

export function isTouchEvery(value: unknown): value is TouchEvery {
  return (TOUCH_EVERY as readonly unknown[]).includes(value);
}

export function isContactKind(value: unknown): value is ContactKind {
  return (CONTACT_KINDS as readonly unknown[]).includes(value);
}

export function normalisePerson(id: unknown, row: Record<string, unknown>): Person | null {
  if (typeof id !== 'string' || !id || !isDayKey(row.since)) return null;
  const name = cleanPersonName(row.name);
  if (!name) return null;
  return {
    id,
    name,
    every: isTouchEvery(row.every) ? row.every : 0,
    close: row.close === true,
    note: cleanPersonNote(row.note),
    since: row.since,
  };
}

export function normaliseContact(id: unknown, row: Record<string, unknown>): Contact | null {
  if (typeof id !== 'string' || !id || typeof row.personId !== 'string' || !row.personId || !isDayKey(row.day)) return null;
  return { id, personId: row.personId, day: row.day, kind: isContactKind(row.kind) ? row.kind : 'talked' };
}

/** The last day you were in touch with each person, up to `upTo`. */
export function lastInTouch(contacts: Iterable<Contact>, upTo: DayKey): Map<string, DayKey> {
  const out = new Map<string, DayKey>();
  for (const c of contacts) {
    if (c.day > upTo) continue;
    const last = out.get(c.personId);
    if (last === undefined || c.day > last) out.set(c.personId, c.day);
  }
  return out;
}

export interface Quiet {
  person: Person;
  /** Days since you were last in touch, or since they were added. */
  days: number;
  /** Whether you have ever logged being in touch. */
  ever: boolean;
}

/** Everyone you've been out of touch with for longer than you wanted, the longest past due first. */
export function goneQuiet(people: Iterable<Person>, contacts: Iterable<Contact>, today: DayKey): Quiet[] {
  const last = lastInTouch(contacts, today);
  const out: Quiet[] = [];
  for (const person of people) {
    if (person.every === 0) continue;
    const from = last.get(person.id) ?? person.since;
    const days = Math.max(0, daysBetween(from, today));
    if (days >= person.every) out.push({ person, days, ever: last.has(person.id) });
  }
  return out.sort((a, b) => b.days / b.person.every - a.days / a.person.every || a.person.name.localeCompare(b.person.name));
}

/** How many different people you were in touch with in the seven days to `today`. */
export function peopleThisWeek(contacts: Iterable<Contact>, today: DayKey): number {
  const from = addDays(today, -6);
  const seen = new Set<string>();
  for (const c of contacts) if (c.day >= from && c.day <= today) seen.add(c.personId);
  return seen.size;
}

/** Days with any contact, up to `upTo`, for the pet's carer trait. */
export function carerDays(contacts: Iterable<Contact>, upTo: DayKey): number {
  const days = new Set<DayKey>();
  for (const c of contacts) if (c.day <= upTo) days.add(c.day);
  return days.size;
}

/** People by name, the ones you could call at night first. */
export function byCloseness(people: Iterable<Person>): Person[] {
  return [...people].sort((a, b) => Number(b.close) - Number(a.close) || a.name.localeCompare(b.name));
}
