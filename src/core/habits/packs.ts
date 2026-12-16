/**
 * Starter packs: a few habits that go together, set up in one tap with
 * reminders that fit the person's day. The words come from the translation
 * files under `packs.<id>` and `packs.habit.<key>`, so a pack is added in the
 * person's language; everything else is here.
 */
import type { DayKey } from '../dates';
import type { Goal, Persona } from '../persona/persona';
import { timeAt, type Anchor, type AreaKey } from '../persona/setup';
import { templateById } from './templates';
import type { Habit, HabitKind, Schedule, TimeOfDay } from './types';

interface PackHabitSpec {
  /** A ready-made habit from templates.ts, or a pack's own habit under `packs.habit.<key>`. */
  template?: string;
  key?: string;
  emoji?: string;
  kind?: HabitKind;
  target?: number;
  /** Translation key for the unit of a count habit. */
  unit?: boolean;
  schedule?: Schedule;
  timeOfDay?: TimeOfDay;
  anchor: Anchor;
  offset?: number;
}

export interface StarterPack {
  id: string;
  emoji: string;
  /** The goals this pack serves, used to put it first. */
  goals: readonly Goal[];
  areas: readonly AreaKey[];
  habits: readonly PackHabitSpec[];
}

const DAILY: Schedule = { type: 'daily' };

export const STARTER_PACKS: readonly StarterPack[] = [
  {
    // The Miracle Morning, Ikigai: a calm start before the phone, then daylight.
    id: 'morning',
    emoji: '🌅',
    goals: ['calm', 'health'],
    areas: ['plan'],
    habits: [
      { template: 'morning', anchor: 'wake', offset: 10 },
      { key: 'onething', emoji: '🎯', timeOfDay: 'morning', anchor: 'wake', offset: 45 },
      { template: 'outdoors', timeOfDay: 'morning', anchor: 'wake', offset: 60 },
    ],
  },
  {
    // Make It Stick and Deep Work: study in focused blocks, then recall.
    id: 'student',
    emoji: '🎓',
    goals: ['focus', 'learn'],
    areas: ['plan', 'reading'],
    habits: [
      { key: 'study', emoji: '📖', kind: 'minutes', target: 50, anchor: 'best' },
      { key: 'recall', emoji: '🧠', timeOfDay: 'evening', anchor: 'bed', offset: -150 },
      { key: 'read', emoji: '📚', kind: 'minutes', target: 20, timeOfDay: 'evening', anchor: 'bed', offset: -60 },
    ],
  },
  {
    // Deep Work, Make Time: one long block a day and a clean stop.
    id: 'deep',
    emoji: '🎧',
    goals: ['focus'],
    areas: ['plan', 'attention'],
    habits: [
      // Sunday to Thursday, the working week in Bangladesh; easy to change on the habit.
      { key: 'deepblock', emoji: '🎧', kind: 'minutes', target: 90, schedule: { type: 'weekdays', days: [0, 1, 2, 3, 4] }, anchor: 'best' },
      { template: 'shutdown', anchor: 'workEnd' },
    ],
  },
  {
    // Outlive, Ikigai: move every day, drink water, stop at 80% full.
    id: 'body',
    emoji: '💪',
    goals: ['health'],
    areas: ['body', 'dayLog'],
    habits: [
      { key: 'walk', emoji: '🚶', kind: 'minutes', target: 30, timeOfDay: 'afternoon', anchor: 'workEnd', offset: 30 },
      { key: 'water', emoji: '💧', kind: 'count', target: 8, unit: true, timeOfDay: 'anytime', anchor: 'wake', offset: 30 },
      { template: 'hara', anchor: 'midday' },
    ],
  },
  {
    // WHO's healthy diet: at least 400 g of fruit and vegetables a day, less than
    // 5 g of salt and free sugars under a tenth of energy; EFSA's 2 to 2.5 litres
    // of water. Habits to tick off, never calories to count.
    id: 'food',
    emoji: '🥗',
    goals: ['health'],
    areas: [],
    habits: [
      { key: 'veg', emoji: '🥦', timeOfDay: 'afternoon', anchor: 'midday' },
      { key: 'fruit', emoji: '🍎', timeOfDay: 'afternoon', anchor: 'midday', offset: 180 },
      { key: 'water', emoji: '💧', kind: 'count', target: 8, unit: true, timeOfDay: 'anytime', anchor: 'wake', offset: 30 },
      { key: 'nosugar', emoji: '🥤', kind: 'avoid', timeOfDay: 'anytime', anchor: 'midday', offset: 60 },
      { key: 'lesssalt', emoji: '🧂', timeOfDay: 'evening', anchor: 'bed', offset: -180 },
    ],
  },
  {
    // Why We Sleep and the Rise app's sleep habits: the same wake time, daylight
    // soon after, no caffeine in the ten hours before bed, and a screen-free last hour.
    id: 'sleep',
    emoji: '😴',
    goals: ['sleep'],
    areas: ['dayLog'],
    habits: [
      { key: 'samewake', emoji: '⏰', timeOfDay: 'morning', anchor: 'wake' },
      { key: 'daylight', emoji: '☀️', timeOfDay: 'morning', anchor: 'wake', offset: 30 },
      { key: 'nocaffeine', emoji: '☕', kind: 'avoid', timeOfDay: 'afternoon', anchor: 'bed', offset: -600 },
      { key: 'screensoff', emoji: '📵', timeOfDay: 'evening', anchor: 'bed', offset: -60 },
    ],
  },
  {
    // Wherever You Go There You Are, The Power of Now: breathe, then write it down.
    id: 'calm',
    emoji: '🧘',
    goals: ['calm'],
    areas: ['reflect', 'attention'],
    habits: [
      { key: 'breathe', emoji: '🌬️', kind: 'minutes', target: 5, timeOfDay: 'morning', anchor: 'wake', offset: 20 },
      { key: 'journal', emoji: '✍️', timeOfDay: 'evening', anchor: 'bed', offset: -45 },
    ],
  },
  {
    // Atomic Habits, Dopamine Nation: make the habit to break hard to do.
    id: 'phone',
    emoji: '📵',
    goals: ['quit', 'calm'],
    areas: ['attention'],
    habits: [
      { key: 'nophonebed', emoji: '🛏️', kind: 'avoid', timeOfDay: 'evening', anchor: 'bed', offset: -30 },
      { key: 'firsthour', emoji: '🌄', kind: 'avoid', timeOfDay: 'morning', anchor: 'wake' },
    ],
  },
  {
    // The Psychology of Money: wait before buying, look back each week.
    id: 'money',
    emoji: '🧾',
    goals: ['money'],
    areas: ['money'],
    habits: [
      { key: 'wait', emoji: '⏳', timeOfDay: 'anytime', anchor: 'midday' },
      { key: 'moneyweek', emoji: '🔎', schedule: { type: 'perWeek', times: 1 }, timeOfDay: 'evening', anchor: 'bed', offset: -120 },
    ],
  },
  {
    // The Good Life: small, regular acts keep people close.
    id: 'people',
    emoji: '🤝',
    goals: ['people'],
    areas: ['people'],
    habits: [{ key: 'reachout', emoji: '💬', schedule: { type: 'perWeek', times: 3 }, timeOfDay: 'evening', anchor: 'bed', offset: -180 }],
  },
];

export function packById(id: string | undefined): StarterPack | undefined {
  return STARTER_PACKS.find((p) => p.id === id);
}

/** Packs in the order that suits the person: those matching their goals first, in goal order, then the rest. */
export function packsFor(persona: Persona | null): StarterPack[] {
  if (!persona) return [...STARTER_PACKS];
  const score = (pack: StarterPack): number => {
    let s = 0;
    persona.goals.forEach((goal, i) => {
      if (pack.goals.includes(goal)) s += 10 - i;
    });
    if (pack.id === 'student' && persona.day === 'study') s += 6;
    if (pack.id === 'deep' && persona.day === 'work') s += 3;
    if (pack.id === 'morning' && persona.best === 'morning') s += 2;
    return s;
  };
  return STARTER_PACKS.map((pack, i) => ({ pack, i, s: score(pack) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.pack);
}

/**
 * The packs worth suggesting first: those that match at least one answer, at most two. First set-up
 * always gets one, so nobody finishes it with no habits; editing a profile never adds one unasked.
 */
export function suggestedPacks(persona: Persona): StarterPack[] {
  const ranked = packsFor(persona);
  const matched = ranked.filter((p) => p.goals.some((g) => persona.goals.includes(g)) || (p.id === 'student' && persona.day === 'study'));
  if (matched.length === 0 && persona.setOn === '') return ranked.slice(0, 1);
  return matched.slice(0, 2);
}

/** Looks up a translation; tests pass a stand-in. */
export type Translate = (key: string) => string;

/** The easiest habits to start each goal with, best first, by template id or pack habit key. */
const FIRST_HABITS: Record<Goal, readonly string[]> = {
  focus: ['onething', 'deepblock', 'shutdown'],
  health: ['walk', 'water', 'veg'],
  calm: ['breathe', 'journal', 'morning'],
  sleep: ['screensoff', 'daylight', 'samewake'],
  learn: ['read', 'recall', 'study'],
  money: ['wait', 'moneyweek'],
  people: ['reachout'],
  quit: ['nophonebed', 'firsthour'],
};

/** Habits to offer one at a time in first set-up. All are due on the day they are added, so the first check-in can follow at once. */
export function firstHabits(goal: Goal, persona: Persona, t: Translate, today: DayKey): Omit<Habit, 'id' | 'order'>[] {
  return FIRST_HABITS[goal].flatMap((id) => {
    const pack = STARTER_PACKS.find((p) => p.habits.some((h) => (h.key ?? h.template) === id));
    if (!pack) return [];
    const [habit] = packHabits({ ...pack, habits: pack.habits.filter((h) => (h.key ?? h.template) === id) }, persona, t, today);
    if (!habit) return [];
    return [habit.schedule.type === 'weekdays' ? { ...habit, schedule: DAILY } : habit];
  });
}

function timeOfDayFor(time: string): TimeOfDay {
  const h = Number(time.slice(0, 2));
  if (h >= 4 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  return 'evening';
}

/** The habits a pack adds, filled in for this person and in their language. */
export function packHabits(pack: StarterPack, persona: Persona, t: Translate, today: DayKey): Omit<Habit, 'id' | 'order'>[] {
  return pack.habits.map((spec) => {
    const reminder = timeAt(persona, spec.anchor, spec.offset ?? 0);
    const tpl = spec.template ? templateById(spec.template) : undefined;
    const base = tpl ? `templates.${tpl.id}` : `packs.habit.${spec.key}`;
    const kind = spec.kind ?? tpl?.kind ?? 'check';
    return {
      name: t(`${base}.name`),
      emoji: spec.emoji ?? tpl?.emoji ?? '🌱',
      identity: t(`${base}.identity`),
      cue: t(`${base}.cue`),
      place: '',
      tiny: t(`${base}.tiny`),
      reason: tpl ? t(`${base}.reason`) : '',
      steps: tpl ? Array.from({ length: tpl.stepCount }, (_, i) => t(`${base}.step${i + 1}`)) : [],
      health: '',
      timeOfDay: spec.timeOfDay ?? tpl?.timeOfDay ?? timeOfDayFor(reminder),
      kind,
      target: kind === 'count' || kind === 'minutes' ? (spec.target ?? 1) : 1,
      unit: spec.unit ? t(`${base}.unit`) : '',
      schedule: spec.schedule ?? tpl?.schedule ?? DAILY,
      reminders: [reminder],
      startDay: today,
      archived: false,
    };
  });
}
