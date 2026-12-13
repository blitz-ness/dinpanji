/**
 * The once-a-day run for someone with a profile: works out what the app has
 * noticed, keeps the learned sleep need up to date, and moves reminders to
 * match when habits actually get done (when that's switched on). Each move is
 * recorded in the profile so it can be seen and undone; a habit whose
 * reminder was put back is never moved again, and none moves more than once
 * a week.
 */
import type { MergeableStore, Store } from 'tinybase';

import { daysBetween, type DayKey } from '@/core/dates';
import { suggestedReminder, usualTime } from '@/core/habits/usualTime';
import type { LearnInput } from '@/core/persona/learn';
import type { ReminderMove } from '@/core/persona/persona';
import { updateHabit } from '@/store/actions';
import { readPersona, updatePersona } from '@/store/persona';

import { loadLearning } from './useLearning';

const MIN_DAYS_BETWEEN_MOVES = 7;

export type DailyInput = Omit<LearnInput, 'sleepNeed'> & { today: DayKey };

/** Runs the day's learning once; returns false when there was nothing to do. */
export async function dailyLearning(store: Store | MergeableStore, input: DailyInput, live: () => boolean): Promise<boolean> {
  const before = readPersona(store);
  if (!before || before.learnedOn === input.today) return false;
  const { learn, refine } = await loadLearning();
  const persona = readPersona(store);
  if (!live() || !persona || persona.learnedOn === input.today) return false;
  const { habits, checkIns, today } = input;
  const insights = learn({ ...input, sleepNeed: persona.sleepNeed });
  const refined = refine({ ...persona, needLearned: 0 }, insights);
  const learnedNeed = insights.some((i) => (i.kind === 'need' || i.kind === 'rebound') && !persona.ignored.includes(i.id))
    ? refined.sleepNeed
    : 0;
  const moves: ReminderMove[] = [];
  store.transaction(() => {
    if (persona.autoTimes) {
      for (const habit of habits) {
        if (habit.archived || habit.reminders.length !== 1 || persona.pinned.includes(habit.id)) continue;
        const recent = persona.moves.find((m) => m.habitId === habit.id);
        if (recent && daysBetween(recent.day, today) < MIN_DAYS_BETWEEN_MOVES) continue;
        const to = suggestedReminder(usualTime(checkIns, habit.id, today), habit.reminders);
        if (!to) continue;
        moves.push({ habitId: habit.id, from: habit.reminders[0] ?? '', to, day: today });
        updateHabit(store, { ...habit, reminders: [to] });
      }
    }
    updatePersona(store, (p) => ({ moves: [...moves, ...p.moves].slice(0, 10), learnedOn: today, needLearned: learnedNeed }));
  });
  return true;
}
