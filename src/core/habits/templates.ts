/**
 * Ready-made habits drawn from the books behind the app. The words come from
 * the translation files under `templates.<id>`, so a template is added in the
 * person's language; everything else is here.
 */
import type { HabitKind, Schedule, TimeOfDay } from './types';

export interface HabitTemplate {
  id: string;
  emoji: string;
  timeOfDay: TimeOfDay;
  kind: HabitKind;
  schedule: Schedule;
  /** How many steps the translations hold, as `templates.<id>.step1` and on. */
  stepCount: number;
  /** A reminder that suits the template, "HH:MM". */
  reminder: string;
}

export const HABIT_TEMPLATES: readonly HabitTemplate[] = [
  {
    // Deep Work: end the workday with the same short ritual, so work stops at work.
    id: 'shutdown',
    emoji: '🌙',
    timeOfDay: 'evening',
    kind: 'check',
    schedule: { type: 'daily' },
    stepCount: 4,
    reminder: '17:30',
  },
];

export function templateById(id: string | undefined): HabitTemplate | undefined {
  return HABIT_TEMPLATES.find((t) => t.id === id);
}
