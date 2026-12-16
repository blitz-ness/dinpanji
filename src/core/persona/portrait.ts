/**
 * A portrait of the person drawn from every part of the app they use: habits, the shape of the
 * day, sleep, movement, work, health, focus, mood, screens, people and reading. It describes and
 * never judges: health figures are only set beside the person's own usual ones, and a part with
 * too little to go on says so instead of guessing. Worked out on the device, never stored.
 */
import type { WorkDay } from '../balance/work';
import { weekMix, type Move } from '../body/body';
import { computerTotals, type ComputerDay } from '../computer/computer';
import { addDays, weekday, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { sleepDebt } from '../daylog/sleepDebt';
import { flowStats, type FocusSession } from '../focus/focus';
import { logFor, type HabitLog } from '../habits/log';
import { bestDayPart, dailySummary, dayPartOf, type DayPart } from '../habits/stats';
import { strength } from '../habits/strength';
import type { CheckIn, Habit } from '../habits/types';
import type { DayVitals } from '../health/vitals';
import { LATE_MINUTES, type DaySignals } from '../signals/signals';

export const PORTRAIT_DAYS = 28;
/** Days a part needs before it says anything. */
export const MIN_DAYS = 5;
const MIN_NIGHTS = 3;
/** The weekly amounts that fill a part of the shape: the WHO's movement advice, and an hour of focus each working day. */
const MOVE_WEEK = 150;
const STRENGTH_WEEK = 2;
const STEPS_DAY = 7000;
const FOCUS_WEEK = 300;
/** Work past hours a day that leaves nothing of the balance score. */
const AFTER_FULL = 120;

export const ASPECTS = [
  'habits',
  'rhythm',
  'sleep',
  'movement',
  'work',
  'health',
  'focus',
  'mind',
  'screens',
  'people',
  'reading',
] as const;
export type AspectKey = (typeof ASPECTS)[number];
/** The parts with an honest "how full", in the order they go round the shape. */
export const SHAPE = ['habits', 'sleep', 'movement', 'focus', 'mind', 'work'] as const satisfies readonly AspectKey[];

export type Unit = 'percent' | 'minutes' | 'number' | 'outOf5' | 'bpm' | 'ms' | 'kg' | 'part' | 'weekday' | 'text';
export interface Fact {
  key: string;
  unit: Unit;
  value: number | string;
}

export interface Aspect {
  key: AspectKey;
  /** 0 to 1 for the parts in SHAPE, else null. */
  score: number | null;
  /** One word for how it looks, the key of its sentence; null when there is too little to say. */
  note: string | null;
  facts: Fact[];
}

export const CHRONOTYPES = ['early', 'day', 'night'] as const;
export type Chronotype = (typeof CHRONOTYPES)[number];

export interface Portrait {
  chronotype: Chronotype | null;
  aspects: Aspect[];
}

export interface PortraitInput {
  habits: readonly Habit[];
  checkIns: readonly CheckIn[];
  logs: Map<string, HabitLog>;
  sessions: readonly FocusSession[];
  dayLogs: readonly DayLog[];
  moves: readonly Move[];
  signals: readonly DaySignals[];
  vitals: readonly DayVitals[];
  work: readonly WorkDay[];
  /** Scored burnout checks, 0 to 100; scored outside so this file stays clear of the balance code. */
  burnout: readonly { day: DayKey; score: number }[];
  computers: readonly ComputerDay[];
  contacts: readonly { day: DayKey; personId: string }[];
  readDays: readonly { day: DayKey; minutes?: number }[];
  books: readonly { status: string; finishedOn: string }[];
  /** 'HH:MM', as answered and refined by what was learned; null before the profile is set up. */
  wake: string | null;
  sleep: string | null;
  sleepNeed: number;
  today: DayKey;
}

const mean = (xs: readonly number[]) => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** From the middle of the night's sleep, as sleep research does: before 2:30 is early, from 4:00 on is late. */
export function chronotype(wake: string, sleep: string): Chronotype {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const asleep = minutes(sleep);
  // Evening times are the day before, so count them back from midnight.
  const middle = ((asleep >= 12 * 60 ? asleep - 1440 : asleep) + minutes(wake)) / 2;
  return middle < 150 ? 'early' : middle >= 240 ? 'night' : 'day';
}

export function portrait(input: PortraitInput): Portrait {
  const { today } = input;
  const from = addDays(today, -(PORTRAIT_DAYS - 1));
  const recent = <T extends { day: DayKey }>(rows: readonly T[]) => rows.filter((r) => r.day >= from && r.day <= today);
  /** The readings above zero of one daily figure; zero means it wasn't read. */
  const read = <T extends { day: DayKey }>(rows: readonly T[], field: (r: T) => number | undefined) =>
    recent(rows)
      .map((r) => field(r) ?? 0)
      .filter((v) => v > 0);

  const aspects: Record<AspectKey, Aspect> = {
    habits: habitsAspect(input, from),
    rhythm: rhythmAspect(input, from),
    sleep: sleepAspect(),
    movement: movementAspect(),
    work: workAspect(),
    health: healthAspect(),
    focus: focusAspect(),
    mind: mindAspect(),
    screens: screensAspect(),
    people: peopleAspect(),
    reading: readingAspect(),
  };

  function sleepAspect(): Aspect {
    const nights = read(input.dayLogs, (l) => l.sleep);
    const average = nights.length >= MIN_NIGHTS ? mean(nights) : null;
    if (average === null) return empty('sleep');
    const debt = sleepDebt(input.dayLogs, today, input.sleepNeed);
    const deep = mean(read(input.signals, (s) => s.deep));
    const rem = mean(read(input.signals, (s) => s.rem));
    const facts: Fact[] = [
      { key: 'sleepAverage', unit: 'minutes', value: average },
      { key: 'sleepNeed', unit: 'minutes', value: input.sleepNeed },
      { key: 'sleepVaries', unit: 'minutes', value: mean(nights.map((n) => Math.abs(n - average)))! },
    ];
    if (debt) facts.push({ key: 'sleepDebt', unit: 'minutes', value: debt.minutes });
    if (deep) facts.push({ key: 'deep', unit: 'minutes', value: deep });
    if (rem) facts.push({ key: 'rem', unit: 'minutes', value: rem });
    return { key: 'sleep', score: clamp(average / input.sleepNeed), note: average >= input.sleepNeed - 30 ? 'enough' : 'short', facts };
  }

  function movementAspect(): Aspect {
    const moves = recent(input.moves);
    const steps = read(input.vitals, (v) => v.steps);
    const hasSteps = steps.length >= MIN_DAYS;
    if (moves.length === 0 && !hasSteps) return empty('movement');
    const mix = weekMix([...input.moves], today);
    const perWeek = (kind: Move['kind']) => moves.filter((m) => m.kind === kind).reduce((s, m) => s + m.minutes, 0) / (PORTRAIT_DAYS / 7);
    const strengthDays = new Set(moves.filter((m) => m.kind === 'strength').map((m) => m.day)).size / (PORTRAIT_DAYS / 7);
    const logged = 0.7 * clamp(perWeek('endurance') / MOVE_WEEK) + 0.3 * clamp(strengthDays / STRENGTH_WEEK);
    const score = Math.max(logged, hasSteps ? clamp(mean(steps)! / STEPS_DAY) : 0);
    const facts: Fact[] = [];
    if (moves.length > 0) {
      facts.push({ key: 'moveWeek', unit: 'minutes', value: mix.endurance });
      facts.push({ key: 'moveUsual', unit: 'minutes', value: perWeek('endurance') });
      facts.push({ key: 'strengthDays', unit: 'number', value: mix.strength });
    }
    if (hasSteps) facts.push({ key: 'steps', unit: 'number', value: mean(steps)! });
    return { key: 'movement', score, note: score >= 0.8 ? 'active' : score >= 0.4 ? 'some' : 'light', facts };
  }

  function workAspect(): Aspect {
    const days = recent(input.work).filter((d) => d.work + d.meetings > 0);
    const check = recent(input.burnout).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
    const enough = days.length >= MIN_DAYS;
    if (!enough && !check) return empty('work');
    const facts: Fact[] = [];
    const scores: number[] = [];
    let after = 0;
    if (enough) {
      after = mean(days.map((d) => d.after + d.meetingsAfter))!;
      scores.push(1 - clamp(after / AFTER_FULL));
      const apps = days.filter((d) => d.hasApps);
      const calendar = days.filter((d) => d.hasCalendar);
      if (apps.length > 0) facts.push({ key: 'workApps', unit: 'minutes', value: mean(apps.map((d) => d.work))! });
      if (calendar.length > 0) facts.push({ key: 'meetings', unit: 'minutes', value: mean(calendar.map((d) => d.meetings))! });
      facts.push({ key: 'afterHours', unit: 'minutes', value: after });
    }
    if (check) {
      scores.push(1 - check.score / 100);
      facts.push({ key: 'burnout', unit: 'number', value: check.score });
    }
    const note = !enough ? 'checked' : after < 15 ? 'inside' : after < 60 ? 'spills' : 'long';
    return { key: 'work', score: mean(scores), note, facts };
  }

  function healthAspect(): Aspect {
    const facts: Fact[] = [];
    let note: string | null = null;
    /** The last week beside the whole window, so a figure is only ever compared with the person's own. */
    const compare = <T extends { day: DayKey }>(rows: readonly T[], field: (r: T) => number | undefined) => {
      const all = read(rows, field);
      const week = read(
        rows.filter((r) => r.day > addDays(today, -7)),
        field,
      );
      return all.length >= MIN_DAYS && week.length >= MIN_NIGHTS ? { week: mean(week)!, usual: mean(all)! } : null;
    };
    const hr = compare(input.signals, (s) => s.restingHr);
    if (hr) {
      facts.push({ key: 'restingHr', unit: 'bpm', value: hr.week });
      note = hr.week - hr.usual >= 3 ? 'higher' : hr.usual - hr.week >= 3 ? 'lower' : 'usual';
    }
    const hrv = compare(input.signals, (s) => s.hrv);
    if (hrv) facts.push({ key: 'hrv', unit: 'ms', value: hrv.week });
    const weight = compare(input.vitals, (v) => v.weight);
    if (weight) facts.push({ key: 'weight', unit: 'kg', value: weight.week });
    return facts.length === 0 ? empty('health') : { key: 'health', score: null, note: note ?? 'measured', facts };
  }

  function focusAspect(): Aspect {
    const sessions = recent(input.sessions).filter((s) => s.minutes > 0);
    if (sessions.length < 3) return empty('focus');
    const total = sessions.reduce((s, x) => s + x.minutes, 0);
    const usual = total / sessions.length;
    const parts: Record<DayPart, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
    for (const s of sessions) parts[dayPartOf(new Date(s.start).getHours())] += s.minutes;
    const flow = flowStats([...sessions], today, PORTRAIT_DAYS);
    const facts: Fact[] = [
      { key: 'focusWeek', unit: 'minutes', value: total / (PORTRAIT_DAYS / 7) },
      { key: 'focusSession', unit: 'minutes', value: usual },
      { key: 'focusPart', unit: 'part', value: flow.bestPart ?? bestDayPart(parts)! },
    ];
    if (flow.rated > 0) facts.push({ key: 'flow', unit: 'outOf5', value: flow.average });
    return { key: 'focus', score: clamp(total / (PORTRAIT_DAYS / 7) / FOCUS_WEEK), note: usual >= 45 ? 'long' : 'short', facts };
  }

  function mindAspect(): Aspect {
    const mood = read(input.dayLogs, (l) => l.mood);
    const energy = read(input.dayLogs, (l) => l.energy);
    const averages = [mood, energy].filter((xs) => xs.length >= MIN_DAYS).map((xs) => mean(xs)!);
    const level = mean(averages);
    if (level === null) return empty('mind');
    const facts: Fact[] = [];
    if (mood.length >= MIN_DAYS) facts.push({ key: 'mood', unit: 'outOf5', value: mean(mood)! });
    if (energy.length >= MIN_DAYS) facts.push({ key: 'energy', unit: 'outOf5', value: mean(energy)! });
    const words = new Map<string, number>();
    for (const l of recent(input.dayLogs)) if (l.word) words.set(l.word, (words.get(l.word) ?? 0) + 1);
    const top = [...words].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 2) facts.push({ key: 'word', unit: 'text', value: top[0] });
    return { key: 'mind', score: (level - 1) / 4, note: level >= 3.7 ? 'bright' : level >= 2.5 ? 'even' : 'low', facts };
  }

  function screensAspect(): Aspect {
    const screen = read(input.signals, (s) => s.screen);
    const unlocks = read(input.signals, (s) => s.unlocks);
    const late = recent(input.signals)
      .map((s) => s.late)
      .filter((v) => v >= 0);
    const computer = [...computerTotals(recent(input.computers)).values()].map((c) => c.active).filter((v) => v > 0);
    if (Math.max(screen.length, computer.length) < MIN_DAYS) return empty('screens');
    const facts: Fact[] = [];
    if (screen.length >= MIN_DAYS) facts.push({ key: 'screen', unit: 'minutes', value: mean(screen)! });
    if (unlocks.length >= MIN_DAYS) facts.push({ key: 'unlocks', unit: 'number', value: mean(unlocks)! });
    if (computer.length >= MIN_DAYS) facts.push({ key: 'computer', unit: 'minutes', value: mean(computer)! });
    const lateAverage = late.length >= MIN_DAYS ? mean(late) : null;
    if (lateAverage !== null) facts.push({ key: 'late', unit: 'minutes', value: lateAverage });
    return { key: 'screens', score: null, note: lateAverage === null ? 'read' : lateAverage >= LATE_MINUTES ? 'late' : 'calm', facts };
  }

  function peopleAspect(): Aspect {
    const contacts = recent(input.contacts);
    if (contacts.length === 0) return empty('people');
    const facts: Fact[] = [
      { key: 'contacts', unit: 'number', value: contacts.length },
      { key: 'peopleSeen', unit: 'number', value: new Set(contacts.map((c) => c.personId)).size },
    ];
    return { key: 'people', score: null, note: 'close', facts };
  }

  function readingAspect(): Aspect {
    const days = new Set(recent(input.readDays).map((d) => d.day)).size;
    const finished = input.books.filter((b) => b.finishedOn !== '').length;
    if (days === 0 && finished === 0) return empty('reading');
    const facts: Fact[] = [
      { key: 'readDays', unit: 'number', value: days },
      { key: 'booksDone', unit: 'number', value: finished },
    ];
    const minutes = recent(input.readDays).reduce((s, d) => s + (d.minutes ?? 0), 0);
    if (minutes > 0) facts.push({ key: 'readWeek', unit: 'minutes', value: minutes / (PORTRAIT_DAYS / 7) });
    return { key: 'reading', score: null, note: 'reads', facts };
  }

  return {
    chronotype: input.wake && input.sleep ? chronotype(input.wake, input.sleep) : null,
    aspects: ASPECTS.map((key) => aspects[key]),
  };
}

/** Which notes are a strength, and which are what makes the days harder. The rest are neither. */
const STRONG = [
  'habits.steady',
  'sleep.enough',
  'movement.active',
  'focus.long',
  'work.inside',
  'mind.bright',
  'screens.calm',
  'people.close',
  'reading.reads',
];
const HARD = ['sleep.short', 'work.long', 'mind.low', 'screens.late', 'work.spills', 'movement.light'];
const SIDE_MAX = 3;
const SHAPE_MIN = 3;

/** The two lists on the persona card, as note ids ('sleep.short'), the most telling first. */
export function cardSides(aspects: readonly Aspect[]): { strong: string[]; hard: string[] } {
  const notes = new Set(aspects.map((a) => `${a.key}.${a.note}`));
  return {
    strong: STRONG.filter((n) => notes.has(n)).slice(0, SIDE_MAX),
    hard: HARD.filter((n) => notes.has(n)).slice(0, SIDE_MAX),
  };
}

/** The parts the shape is drawn from, in order; null when too few are known, or none were given. */
export function shapeParts(aspects: readonly Aspect[]): Aspect[] | null {
  const parts = SHAPE.map((key) => aspects.find((a) => a.key === key) ?? empty(key));
  return parts.filter((p) => p.score !== null).length < SHAPE_MIN ? null : parts;
}

function empty(key: AspectKey): Aspect {
  return { key, score: null, note: null, facts: [] };
}

function habitsAspect({ habits, logs, today }: PortraitInput, from: DayKey): Aspect {
  const active = habits.filter((h) => !h.archived);
  // Today isn't over, so it only counts from tomorrow.
  const days = dailySummary(active, logs, addDays(today, -1), PORTRAIT_DAYS);
  const planned = days.reduce((s, d) => s + d.planned, 0);
  if (days.filter((d) => d.planned > 0).length < MIN_DAYS) return empty('habits');
  const rate = days.reduce((s, d) => s + d.done, 0) / planned;
  const facts: Fact[] = [{ key: 'habitsRate', unit: 'percent', value: rate }];
  const strongest = active.map((h) => ({ h, s: strength(h, logFor(logs, h.id), today) })).sort((a, b) => b.s - a.s)[0];
  if (strongest && strongest.s > 0) facts.push({ key: 'habitsStrongest', unit: 'text', value: strongest.h.name });
  let done = 0;
  let tiny = 0;
  for (const h of active) {
    for (const [day, total] of logFor(logs, h.id).totals) {
      if (day < from || day > today || (total.amount <= 0 && !total.tiny)) continue;
      done += 1;
      if (total.tiny) tiny += 1;
    }
  }
  if (tiny > 0) facts.push({ key: 'habitsTiny', unit: 'percent', value: tiny / done });
  return { key: 'habits', score: rate, note: rate >= 0.8 ? 'steady' : rate >= 0.4 ? 'building' : 'gentle', facts };
}

function rhythmAspect({ checkIns, today }: PortraitInput, from: DayKey): Aspect {
  const parts: Record<DayPart, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const weekdays = new Array<number>(7).fill(0);
  const days = new Set<DayKey>();
  for (const c of checkIns) {
    if (c.day < from || c.day > today || !(c.amount > 0 || c.tiny)) continue;
    days.add(c.day);
    weekdays[weekday(c.day)]! += 1;
    if (c.at > 0) parts[dayPartOf(new Date(c.at).getHours())] += 1;
  }
  const part = bestDayPart(parts);
  if (days.size < MIN_DAYS || !part) return empty('rhythm');
  return {
    key: 'rhythm',
    score: null,
    note: part,
    facts: [
      { key: 'busyPart', unit: 'part', value: part },
      { key: 'busyDay', unit: 'weekday', value: weekdays.indexOf(Math.max(...weekdays)) },
      { key: 'activeDays', unit: 'number', value: days.size },
    ],
  };
}
