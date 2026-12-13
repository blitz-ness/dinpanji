/**
 * Everything the screens need to draw the pet, in one pure function.
 */
import type { DayKey } from '../dates';
import type { HabitLog } from '../habits/log';
import { completionOn } from '../habits/log';
import type { CheckIn, Habit } from '../habits/types';
import { petMood, type PetMood } from './mood';
import { stageForActiveDays, type PetStageProgress } from './stage';
import { rankTraits, type PetTrait } from './traits';

/** Colour variants of the one species. */
export const PET_COLORS = ['moss', 'sky', 'sun', 'plum'] as const;
export type PetColor = (typeof PET_COLORS)[number];
export const DEFAULT_PET_COLOR: PetColor = 'moss';
export const MAX_PET_NAME_LENGTH = 24;

export function normalisePetColor(value: unknown): PetColor {
  return (PET_COLORS as readonly unknown[]).includes(value) ? (value as PetColor) : DEFAULT_PET_COLOR;
}

export function normalisePetName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_PET_NAME_LENGTH);
}

export interface PetState extends PetStageProgress {
  activeDays: number;
  mood: PetMood;
  /** The leading trait, shown from the sprout stage. */
  trait: PetTrait | null;
  /** The second trait, shown from the adult stage. */
  secondTrait: PetTrait | null;
}

const STAGE_INDEX = { seed: 0, hatchling: 1, sprout: 2, young: 3, adult: 4, sage: 5 } as const;

/** Days with at least one check-in. */
export function activeDayKeys(checkIns: Iterable<CheckIn>): Set<DayKey> {
  const days = new Set<DayKey>();
  for (const c of checkIns) if (c.amount > 0 || c.tiny) days.add(c.day);
  return days;
}

export function petState(
  habits: Habit[],
  logs: Map<string, HabitLog>,
  activeDays: Set<DayKey>,
  today: DayKey,
  hour: number,
  extra: ReadonlyMap<PetTrait, number> = new Map(),
  restDays: ReadonlySet<DayKey> = new Set(),
): PetState {
  const progress = stageForActiveDays(activeDays.size);
  const index = STAGE_INDEX[progress.stage];
  const ranked = index >= STAGE_INDEX.sprout ? rankTraits(habits, logs, today, extra) : [];
  return {
    ...progress,
    activeDays: activeDays.size,
    // A planned rest day counts as a good day for the mood, but the pet only grows on days you did something.
    mood: petMood(restDays.size > 0 ? [...activeDays, ...restDays] : activeDays, today, hour),
    trait: ranked[0]?.trait ?? null,
    secondTrait: index >= STAGE_INDEX.adult ? (ranked[1]?.trait ?? null) : null,
  };
}

export interface HomeItem {
  habitId: string;
  emoji: string;
  name: string;
  doneToday: boolean;
}

/** The pet's room holds one object per active habit, lit up once it is done today. */
export function homeItems(habits: Habit[], logs: Map<string, HabitLog>, today: DayKey): HomeItem[] {
  return habits
    .filter((h) => !h.archived)
    .map((h) => {
      const log = logs.get(h.id);
      return {
        habitId: h.id,
        emoji: h.emoji,
        name: h.name,
        doneToday: log ? completionOn(h, log, today) >= 1 : false,
      };
    });
}
