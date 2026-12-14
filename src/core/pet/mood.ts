/**
 * The pet's mood, worked out from the days you checked in. It never punishes:
 * after a few quiet days it naps, and when you come back it throws a small
 * welcome-back party.
 */
import { daysBetween, type DayKey } from '../dates';

export const PET_MOODS = ['waiting', 'happy', 'sleeping', 'napping', 'welcomeBack', 'resting'] as const;
export type PetMood = (typeof PET_MOODS)[number];

/** Quiet days in a row after which the pet naps instead of waiting. */
export const NAP_AFTER_DAYS = 3;

export function isNight(hour: number): boolean {
  return hour >= 22 || hour < 5;
}

/**
 * @param activeDays every day with at least one check-in, in any order
 * @param today the local day
 * @param hour the local hour, 0 to 23
 */
export function petMood(activeDays: Iterable<DayKey>, today: DayKey, hour: number): PetMood {
  let last: DayKey | null = null;
  let activeToday = false;
  for (const day of activeDays) {
    if (day === today) activeToday = true;
    else if (day < today && (last === null || day > last)) last = day;
  }

  if (activeToday) {
    // Back after a nap: quiet days in a row before today.
    if (last !== null && daysBetween(last, today) - 1 >= NAP_AFTER_DAYS) return 'welcomeBack';
    return 'happy';
  }
  if (last !== null && daysBetween(last, today) - 1 >= NAP_AFTER_DAYS) return 'napping';
  if (isNight(hour)) return 'sleeping';
  return 'waiting';
}

/**
 * On a day the burnout forecast reads strained or at risk, the pet rests with
 * you instead of waiting: a quiet day is what's wanted. A day you showed up
 * still makes it happy.
 */
export function restingMood(mood: PetMood, rests: boolean): PetMood {
  return rests && (mood === 'waiting' || mood === 'napping') ? 'resting' : mood;
}
