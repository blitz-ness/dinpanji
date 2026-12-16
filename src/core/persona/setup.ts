/**
 * Turning the profile into a day: reminder times tied to waking, the best
 * hours, the end of work and bedtime; the habit limit for a pace; and the
 * areas worth turning on. Only the profile screen and the starter packs use
 * it, so it stays out of the code every screen loads.
 */
import { addDays, type DayKey } from '../dates';
import { DEFAULT_PERSONA, type Goal, type Pace, type Persona } from './persona';

/** The wake-up and bed times offered as choices. */
export const WAKE_TIMES = ['05:00', '05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '09:00'] as const;
export const SLEEP_TIMES = ['21:30', '22:00', '22:30', '23:00', '23:30', '00:00', '01:00'] as const;

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function fromMinutes(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Days to settle in before the pet asks when the day starts and ends. */
const ASK_AFTER_DAYS = 3;

/** First set-up leaves the day at its defaults; true once it is time to ask about them. */
export function askAboutDay(p: Persona | null, today: DayKey): boolean {
  if (!p || p.setOn === '' || today < addDays(p.setOn, ASK_AFTER_DAYS)) return false;
  return p.wake === DEFAULT_PERSONA.wake && p.sleep === DEFAULT_PERSONA.sleep && p.best === DEFAULT_PERSONA.best;
}

/** Points in the day a reminder can be tied to. */
export type Anchor = 'wake' | 'best' | 'midday' | 'workEnd' | 'bed';

/** The start of the person's best hours. */
function bestStart(p: Persona): number {
  const wake = toMinutes(p.wake);
  if (p.best === 'morning') return wake + 90;
  if (p.best === 'afternoon') return 14 * 60;
  return Math.max(18 * 60, toMinutes(p.sleep) - 4 * 60 < 12 * 60 ? 19 * 60 : toMinutes(p.sleep) - 4 * 60);
}

/** The time of an anchor plus an offset in minutes, rounded to five minutes. */
export function timeAt(p: Persona, anchor: Anchor, offset = 0): string {
  const base =
    anchor === 'wake'
      ? toMinutes(p.wake)
      : anchor === 'best'
        ? bestStart(p)
        : anchor === 'midday'
          ? 13 * 60
          : anchor === 'workEnd'
            ? p.day === 'study'
              ? 18 * 60
              : 17 * 60 + 30
            : toMinutes(p.sleep) < 12 * 60
              ? toMinutes(p.sleep) + 1440
              : toMinutes(p.sleep);
  return fromMinutes(Math.round((base + offset) / 5) * 5);
}

/** How many habits at once suits the pace: a few done well first (Atomic Habits, The One Thing). */
export function limitFor(pace: Pace): number {
  return pace === 'gentle' ? 3 : 5;
}

/** The optional areas each goal turns on. */
const GOAL_AREAS: Record<Goal, readonly AreaKey[]> = {
  focus: ['plan', 'energy', 'calm'],
  health: ['body', 'dayLog'],
  calm: ['calm', 'reflect', 'attention'],
  sleep: ['dayLog', 'energy'],
  learn: ['reading'],
  money: ['money'],
  people: ['people'],
  quit: ['attention'],
};

export const AREA_KEYS = [
  'dayLog',
  'energy',
  'calm',
  'compass',
  'plan',
  'body',
  'attention',
  'reflect',
  'reading',
  'money',
  'people',
] as const;
export type AreaKey = (typeof AREA_KEYS)[number];

/** The areas worth turning on for these answers, in a steady order. */
export function areasFor(p: Persona): AreaKey[] {
  const on = new Set<AreaKey>();
  for (const goal of p.goals) for (const area of GOAL_AREAS[goal]) on.add(area);
  if (p.day === 'study' || p.day === 'work') on.add('plan');
  if (p.goals.length >= 2) on.add('compass');
  return AREA_KEYS.filter((a) => on.has(a));
}
