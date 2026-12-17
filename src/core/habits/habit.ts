import { isDayKey, type DayKey } from '../dates';
import { healthFor } from '../health/health';
import { normalisePact } from './pact';
import { normaliseSchedule } from './schedule';
import { HABIT_KINDS, TIMES_OF_DAY, type Habit, type HabitKind, type ReminderTime, type TimeOfDay } from './types';

export const MAX_NAME_LENGTH = 60;
export const MAX_TEXT_LENGTH = 120;
export const MAX_REMINDERS = 4;
export const MAX_STEPS = 8;
/** Gentle default limit on active habits (Essentialism). It can be raised in settings. */
export const DEFAULT_HABIT_LIMIT = 5;
export const MAX_HABIT_LIMIT = 50;

export const DEFAULT_EMOJI = '🌱';

const REMINDER = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isReminderTime(value: unknown): value is ReminderTime {
  return typeof value === 'string' && REMINDER.test(value);
}

export function parseReminderTime(value: ReminderTime): { hour: number; minute: number } {
  const m = REMINDER.exec(value);
  if (!m) throw new RangeError(`Not a reminder time: ${value}`);
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

/** The fields a person fills in; everything else gets a default. */
export type HabitDraft = Partial<Omit<Habit, 'id'>> & { name: string };

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

function defaultTarget(kind: HabitKind): number {
  if (kind === 'count') return 8;
  if (kind === 'minutes') return 20;
  return 1;
}

/**
 * Turns stored or typed values into a valid habit, fixing anything out of
 * range rather than failing, so a bad value from an old version or another
 * device can never crash the app.
 */
export function normaliseHabit(id: string, raw: Record<string, unknown>, today: DayKey): Habit {
  const kind = oneOf<HabitKind>(raw.kind, HABIT_KINDS, 'check');
  const usesTarget = kind === 'count' || kind === 'minutes';
  const rawTarget = typeof raw.target === 'number' && Number.isFinite(raw.target) ? Math.round(raw.target) : 0;
  const reminders = Array.isArray(raw.reminders) ? [...new Set(raw.reminders.filter(isReminderTime))].sort().slice(0, MAX_REMINDERS) : [];
  const emoji = text(raw.emoji, 16);
  const steps = Array.isArray(raw.steps)
    ? raw.steps
        .map((step) => text(step, MAX_TEXT_LENGTH))
        .filter((step) => step.length > 0)
        .slice(0, MAX_STEPS)
    : [];
  const insteadId = text(raw.insteadId, 64);
  const pact = normalisePact(raw.pact);

  return {
    id,
    name: text(raw.name, MAX_NAME_LENGTH),
    emoji: emoji || DEFAULT_EMOJI,
    identity: text(raw.identity, MAX_TEXT_LENGTH),
    cue: text(raw.cue, MAX_TEXT_LENGTH),
    place: text(raw.place, MAX_TEXT_LENGTH),
    tiny: text(raw.tiny, MAX_TEXT_LENGTH),
    reason: text(raw.reason, MAX_TEXT_LENGTH),
    steps,
    health: healthFor(kind, raw.health),
    timeOfDay: oneOf<TimeOfDay>(raw.timeOfDay, TIMES_OF_DAY, 'anytime'),
    kind,
    target: usesTarget ? (rawTarget >= 1 ? Math.min(rawTarget, 10_000) : defaultTarget(kind)) : 1,
    unit: kind === 'count' ? text(raw.unit, 24) : '',
    schedule: normaliseSchedule(raw.schedule),
    reminders,
    startDay: isDayKey(raw.startDay) ? raw.startDay : today,
    archived: raw.archived === true,
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : 0,
    ...(insteadId && kind === 'avoid' ? { insteadId } : {}),
    ...(pact ? { pact } : {}),
  };
}

export interface HabitProblem {
  field: 'name';
  problem: 'required';
}

/** Checks what the person must fix before saving. */
export function validateDraft(draft: HabitDraft): HabitProblem[] {
  return draft.name.trim() ? [] : [{ field: 'name', problem: 'required' }];
}

/** Whether adding one more active habit goes past the person's limit. */
export function isOverLimit(activeHabits: number, limit: number): boolean {
  return activeHabits >= limit;
}

export function normaliseLimit(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_HABIT_LIMIT, Math.max(1, Math.round(value)))
    : DEFAULT_HABIT_LIMIT;
}
