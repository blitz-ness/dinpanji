/**
 * The pet's journal: moments worth remembering, worked out from your history
 * each time, so nothing extra is stored or synced.
 */
import { daysBetween, type DayKey } from '../dates';
import type { HabitLog } from '../habits/log';
import { strengthSeries } from '../habits/strength';
import type { WeekReview } from '../habits/review';
import type { Habit } from '../habits/types';
import { NAP_AFTER_DAYS } from './mood';
import { PET_STAGES, type PetStageId } from './stage';
import { rankTraits, type PetTrait } from './traits';

/** Strength levels the journal celebrates, with their names. */
export const STRENGTH_MILESTONES = [
  { level: 0.5, id: 'rooted' },
  { level: 0.8, id: 'strong' },
] as const;
export type StrengthMilestone = (typeof STRENGTH_MILESTONES)[number]['id'];

export type JournalEntry =
  | { kind: 'planted'; day: DayKey }
  | { kind: 'stage'; day: DayKey; stage: PetStageId }
  | { kind: 'trait'; day: DayKey; trait: PetTrait; second: boolean }
  | { kind: 'welcomeBack'; day: DayKey; away: number }
  | { kind: 'habit'; day: DayKey; habitId: string; milestone: StrengthMilestone }
  | { kind: 'review'; day: DayKey; weekStart: DayKey; oneThing: string };

/** Order within a single day, so entries read naturally. */
const KIND_ORDER: Record<JournalEntry['kind'], number> = {
  planted: 0,
  welcomeBack: 1,
  stage: 2,
  trait: 3,
  habit: 4,
  review: 5,
};

export const JOURNAL_LIMIT = 60;

/**
 * Builds the journal, newest first, at most `JOURNAL_LIMIT` entries.
 * @param activeDays every day with at least one check-in
 * @param reviews finished weekly reviews; the pet writes a page for each
 */
export function buildJournal(
  habits: Habit[],
  logs: Map<string, HabitLog>,
  activeDays: Iterable<DayKey>,
  today: DayKey,
  reviews: Iterable<WeekReview> = [],
): JournalEntry[] {
  const days = [...new Set(activeDays)].filter((d) => d <= today).sort();
  const entries: JournalEntry[] = [];
  const first = days[0];
  if (first !== undefined) entries.push({ kind: 'planted', day: first });

  for (let i = 1; i < days.length; i++) {
    const day = days[i]!;
    const away = daysBetween(days[i - 1]!, day) - 1;
    if (away >= NAP_AFTER_DAYS) entries.push({ kind: 'welcomeBack', day, away });
  }

  for (const stage of PET_STAGES) {
    if (stage.minActiveDays === 0) continue;
    const day = days[stage.minActiveDays - 1];
    if (day === undefined) continue;
    entries.push({ kind: 'stage', day, stage: stage.id });
    // The first trait arrives as a sprout, the second as an adult.
    if (stage.id === 'sprout' || stage.id === 'adult') {
      const second = stage.id === 'adult';
      const ranked = rankTraits(habits, logs, day);
      const pick = ranked[second ? 1 : 0];
      if (pick) entries.push({ kind: 'trait', day, trait: pick.trait, second });
    }
  }

  for (const habit of habits) {
    const log = logs.get(habit.id);
    if (!log) continue;
    let next = 0;
    for (const point of strengthSeries(habit, log, today)) {
      const milestone = STRENGTH_MILESTONES[next];
      if (!milestone) break;
      if (point.score >= milestone.level) {
        entries.push({ kind: 'habit', day: point.day, habitId: habit.id, milestone: milestone.id });
        next++;
      }
    }
  }

  for (const review of reviews) {
    if (review.day <= today) entries.push({ kind: 'review', day: review.day, weekStart: review.weekStart, oneThing: review.oneThing.trim() });
  }

  entries.sort((a, b) =>
    a.day === b.day ? KIND_ORDER[b.kind] - KIND_ORDER[a.kind] : a.day < b.day ? 1 : -1,
  );
  return entries.slice(0, JOURNAL_LIMIT);
}
