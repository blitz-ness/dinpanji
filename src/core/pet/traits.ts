/**
 * Traits: the pet takes its look from who you are becoming. Each habit's
 * identity ("a reader") is matched to a trait family by keywords in English and
 * Bangla, falling back to the habit's name. The trait with the most done days
 * leads.
 */
import type { HabitLog } from '../habits/log';
import { completionOn } from '../habits/log';
import type { Habit } from '../habits/types';

export const PET_TRAITS = ['reader', 'mover', 'calm', 'maker', 'learner', 'carer', 'explorer'] as const;
export type PetTrait = (typeof PET_TRAITS)[number];

/** Keyword stems for each trait. Matching is by substring on lower-case text. */
const KEYWORDS: Record<Exclude<PetTrait, 'explorer'>, string[]> = {
  reader: ['read', 'book', 'novel', 'quran', 'পড়', 'পাঠ', 'বই', 'কুরআন'],
  mover: [
    'run',
    'walk',
    'jog',
    'gym',
    'exercis',
    'workout',
    'yoga',
    'fit',
    'sport',
    'swim',
    'cycl',
    'push-up',
    'pushup',
    'stretch',
    'athlet',
    'দৌড়',
    'হাঁট',
    'ব্যায়াম',
    'যোগ',
    'সাঁতার',
  ],
  calm: [
    'meditat',
    'pray',
    'salah',
    'namaz',
    'breath',
    'calm',
    'mindful',
    'gratitud',
    'journal',
    'sleep',
    'ধ্যান',
    'নামাজ',
    'নামায',
    'শান্ত',
    'কৃতজ্ঞ',
    'ঘুম',
    'প্রার্থনা',
    'শ্বাস',
    'অস্থির',
    'ডায়েরি',
    'নিজের মন',
  ],
  maker: [
    'writ',
    'code',
    'coding',
    'build',
    'draw',
    'paint',
    'music',
    'guitar',
    'sing',
    'creat',
    'design',
    'craft',
    'লিখ',
    'লেখ',
    'আঁক',
    'গান',
    'কোড',
    'তৈরি',
    'সৃষ্টি',
  ],
  learner: [
    'learn',
    'study',
    'student',
    'practis',
    'practic',
    'language',
    'course',
    'research',
    'শিখ',
    'শেখ',
    'পড়াশোনা',
    'অধ্যয়ন',
    'গবেষ',
    'ভাষা',
  ],
  carer: [
    'water',
    'eat',
    'cook',
    'health',
    'vitamin',
    'floss',
    'teeth',
    'sugar',
    'smok',
    'family',
    'looks after',
    'call',
    'clean',
    'tidy',
    'পানি',
    'খাও',
    'খাব',
    'খায়',
    'খাই',
    'খেয়াল',
    'রান্না',
    'স্বাস্থ্য',
    'পরিবার',
    'পরিষ্কার',
    'চিনি',
  ],
};

/** Order used to break ties, so the result never depends on map order. */
const ORDER: readonly PetTrait[] = PET_TRAITS;

function match(text: string): PetTrait | null {
  // Letters like য় can be typed as one character or two; NFC makes them equal.
  const lower = text.toLocaleLowerCase().normalize('NFC');
  if (!lower.trim()) return null;
  for (const trait of ORDER) {
    if (trait === 'explorer') continue;
    if (KEYWORDS[trait].some((k) => lower.includes(k.normalize('NFC')))) return trait;
  }
  return null;
}

/** The trait a habit feeds: its identity first, then its name, else explorer. */
export function traitOf(habit: Pick<Habit, 'identity' | 'name'>): PetTrait {
  return match(habit.identity) ?? match(habit.name) ?? 'explorer';
}

export interface TraitScore {
  trait: PetTrait;
  /** Done days of habits that feed this trait. */
  days: number;
}

/**
 * Traits ranked by done days, highest first, counting only days up to and
 * including `upTo`. Traits with no done days are left out. `extra` adds days
 * from life areas outside habits, such as movement or breathing.
 */
export function rankTraits(
  habits: Habit[],
  logs: Map<string, HabitLog>,
  upTo: string,
  extra: ReadonlyMap<PetTrait, number> = new Map(),
): TraitScore[] {
  const tally = new Map<PetTrait, number>(extra);
  for (const habit of habits) {
    const log = logs.get(habit.id);
    if (!log) continue;
    let days = 0;
    for (const day of log.totals.keys()) {
      if (day <= upTo && completionOn(habit, log, day) >= 1) days++;
    }
    if (days === 0) continue;
    const trait = traitOf(habit);
    tally.set(trait, (tally.get(trait) ?? 0) + days);
  }
  return [...tally.entries()]
    .map(([trait, days]) => ({ trait, days }))
    .sort((a, b) => b.days - a.days || ORDER.indexOf(a.trait) - ORDER.indexOf(b.trait));
}
