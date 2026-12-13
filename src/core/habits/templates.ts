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
  {
    // Ikigai ("don't hurry") and The Miracle Morning: the same few calm steps before the phone.
    id: 'morning',
    emoji: '🌅',
    timeOfDay: 'morning',
    kind: 'check',
    schedule: { type: 'daily' },
    stepCount: 4,
    reminder: '06:30',
  },
  {
    // Ikigai: hara hachi bu, stop eating at about 80% full.
    id: 'hara',
    emoji: '🍚',
    timeOfDay: 'afternoon',
    kind: 'check',
    schedule: { type: 'daily' },
    stepCount: 0,
    reminder: '13:00',
  },
  {
    // Ikigai and shinrin-yoku (forest bathing): a little time in nature every day.
    id: 'outdoors',
    emoji: '🌳',
    timeOfDay: 'afternoon',
    kind: 'check',
    schedule: { type: 'daily' },
    stepCount: 0,
    reminder: '14:00',
  },
  {
    // Goodbye, Things and kaizen's tiny steps: let go of one thing a day.
    id: 'declutter',
    emoji: '🧺',
    timeOfDay: 'evening',
    kind: 'check',
    schedule: { type: 'daily' },
    stepCount: 0,
    reminder: '21:00',
  },
];

export function templateById(id: string | undefined): HabitTemplate | undefined {
  return HABIT_TEMPLATES.find((t) => t.id === id);
}
