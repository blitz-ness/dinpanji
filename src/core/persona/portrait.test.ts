import { describe, expect, it } from 'vitest';

import type { WorkDay } from '../balance/work';
import { addDays, dayRange } from '../dates';
import { buildLogs } from '../habits/log';
import type { CheckIn, Habit } from '../habits/types';
import type { DaySignals } from '../signals/signals';
import { ASPECTS, cardSides, chronotype, portrait, SHAPE, shapeParts, type AspectKey, type PortraitInput } from './portrait';

const today = '2026-12-16';
const last = (n: number) => dayRange(addDays(today, -(n - 1)), today);

const none: PortraitInput = {
  habits: [],
  checkIns: [],
  logs: new Map(),
  sessions: [],
  dayLogs: [],
  moves: [],
  signals: [],
  vitals: [],
  work: [],
  burnout: [],
  computers: [],
  contacts: [],
  readDays: [],
  books: [],
  wake: null,
  sleep: null,
  sleepNeed: 480,
  today,
};

const aspect = (input: Partial<PortraitInput>, key: AspectKey) => portrait({ ...none, ...input }).aspects.find((a) => a.key === key)!;
const fact = (input: Partial<PortraitInput>, key: AspectKey, name: string) => aspect(input, key).facts.find((f) => f.key === name)?.value;

const habit: Habit = {
  id: 'h',
  name: 'Read',
  emoji: '📚',
  identity: '',
  cue: '',
  place: '',
  tiny: 'One page',
  reason: '',
  steps: [],
  health: '',
  timeOfDay: 'anytime',
  kind: 'check',
  target: 1,
  unit: '',
  schedule: { type: 'daily' },
  reminders: [],
  startDay: addDays(today, -60),
  archived: false,
  order: 0,
};
const checkIn = (day: string, tiny = false): CheckIn => ({
  habitId: 'h',
  day,
  device: 'd',
  amount: tiny ? 0 : 1,
  tiny,
  at: new Date(`${day}T07:30:00`).getTime(),
});
const signal = (day: string, over: Partial<DaySignals>): DaySignals => ({
  day,
  restingHr: 0,
  hrv: 0,
  deep: 0,
  rem: 0,
  screen: 0,
  unlocks: 0,
  late: -1,
  ...over,
});
const workDay = (day: string, over: Partial<WorkDay>): WorkDay => ({
  day,
  work: 300,
  after: 0,
  mixed: 0,
  mixedAfter: 0,
  span: 480,
  meetings: 0,
  meetingCount: 0,
  chain: 0,
  meetingsAfter: 0,
  hasApps: true,
  hasCalendar: false,
  ...over,
});

describe('the chronotype', () => {
  it('follows the middle of the night, across midnight', () => {
    expect(chronotype('05:30', '22:00')).toBe('early');
    expect(chronotype('06:30', '23:00')).toBe('day');
    expect(chronotype('09:00', '01:00')).toBe('night');
    expect(chronotype('08:00', '00:00')).toBe('night');
  });
});

describe('the persona card', () => {
  it('sorts the notes into strengths and what is hard, three of each at most', () => {
    const note = (key: AspectKey, n: string | null) => ({ key, note: n, score: null, facts: [] });
    expect(cardSides([note('sleep', 'short'), note('habits', 'steady'), note('work', null), note('health', 'higher')])).toEqual({
      strong: ['habits.steady'],
      hard: ['sleep.short'],
    });
    const many = [
      note('people', 'close'),
      note('reading', 'reads'),
      note('mind', 'bright'),
      note('work', 'inside'),
      note('habits', 'steady'),
    ];
    expect(cardSides(many).strong).toEqual(['habits.steady', 'work.inside', 'mind.bright']);
  });

  it('draws the shape only once three of its parts are known, and copes with no parts at all', () => {
    const part = (key: AspectKey, score: number | null) => ({ key, note: null, score, facts: [] });
    expect(shapeParts([])).toBeNull();
    expect(shapeParts(SHAPE.map((key, i) => part(key, i < 2 ? 0.5 : null)))).toBeNull();
    const three = shapeParts([part('work', 0.5), part('sleep', 0), part('habits', 1)]);
    expect(three?.map((p) => [p.key, p.score])).toEqual([
      ['habits', 1],
      ['sleep', 0],
      ['movement', null],
      ['focus', null],
      ['mind', null],
      ['work', 0.5],
    ]);
  });
});

describe('the portrait', () => {
  it('says nothing it cannot back up', () => {
    const empty = portrait(none);
    expect(empty.chronotype).toBeNull();
    expect(empty.aspects.map((a) => a.key)).toEqual([...ASPECTS]);
    expect(empty.aspects.every((a) => a.note === null && a.score === null && a.facts.length === 0)).toBe(true);
  });

  it('reads the habits, leaving an unfinished today out', () => {
    const checkIns = last(29)
      .slice(0, 28)
      .map((d, i) => checkIn(d, i % 4 === 0));
    const input = { habits: [habit], checkIns, logs: buildLogs(checkIns, []) };
    expect(aspect(input, 'habits')).toMatchObject({ score: 1, note: 'steady' });
    expect(fact(input, 'habits', 'habitsStrongest')).toBe('Read');
    expect(fact(input, 'habits', 'habitsTiny')).toBeCloseTo(0.25, 1);
    expect(aspect(input, 'rhythm').note).toBe('morning');
    expect(fact(input, 'rhythm', 'activeDays')).toBe(27);
  });

  it('sets sleep beside the need and measures how much it varies', () => {
    const dayLogs = last(10).map((day, i) => ({ day, mood: 4, energy: 3, sleep: i % 2 ? 360 : 420, word: i < 2 ? 'busy' : '' }));
    expect(aspect({ dayLogs }, 'sleep')).toMatchObject({ note: 'short', score: 390 / 480 });
    expect(fact({ dayLogs }, 'sleep', 'sleepVaries')).toBe(30);
    expect(aspect({ dayLogs, sleepNeed: 400 }, 'sleep').note).toBe('enough');
    expect(aspect({ dayLogs }, 'mind')).toMatchObject({ note: 'even', score: 0.625 });
    expect(fact({ dayLogs }, 'mind', 'word')).toBe('busy');
    expect(aspect({ dayLogs: dayLogs.slice(0, 2) }, 'sleep').note).toBeNull();
  });

  it('counts movement from logs or from steps, whichever says more', () => {
    const moves = last(28)
      .filter((_, i) => i % 7 === 0)
      .map((day) => ({ id: day, day, kind: 'endurance' as const, minutes: 150, at: 0 }));
    expect(aspect({ moves }, 'movement').score).toBeCloseTo(0.7);
    const vitals = last(6).map((day) => ({ day, steps: 9000 }));
    expect(aspect({ moves, vitals }, 'movement')).toMatchObject({ score: 1, note: 'active' });
    expect(aspect({ vitals: vitals.slice(0, 3) }, 'movement').note).toBeNull();
  });

  it('sees work that spills over, and skips days with nothing read', () => {
    const work = last(8).map((day, i) => workDay(day, i < 2 ? { work: 0 } : { after: 60 }));
    expect(aspect({ work }, 'work')).toMatchObject({ note: 'long', score: 0.5 });
    expect(fact({ work }, 'work', 'workApps')).toBe(300);
    expect(fact({ work }, 'work', 'meetings')).toBeUndefined();
    // The burnout check alone is enough for a score.
    const burnout = [
      { day: addDays(today, -7), score: 90 },
      { day: today, score: 50 },
    ];
    expect(aspect({ burnout }, 'work')).toMatchObject({ note: 'checked', score: 0.5 });
  });

  it("compares the heart only with the person's own usual", () => {
    const signals = last(20).map((day, i) => signal(day, { restingHr: i >= 13 ? 66 : 58 }));
    expect(aspect({ signals }, 'health')).toMatchObject({ note: 'higher', score: null });
    expect(aspect({ vitals: last(8).map((day) => ({ day, weight: 70 })) }, 'health').note).toBe('measured');
  });

  it('keeps an unread night apart from a calm one', () => {
    const unread = last(6).map((day) => signal(day, { screen: 200 }));
    expect(aspect({ signals: unread }, 'screens').note).toBe('read');
    expect(aspect({ signals: unread.map((s) => ({ ...s, late: 0 })) }, 'screens').note).toBe('calm');
    expect(aspect({ signals: unread.map((s) => ({ ...s, late: 45 })) }, 'screens').note).toBe('late');
  });

  it('finds the focus, the people and the books', () => {
    const sessions = last(4).map((day) => ({
      id: day,
      habitId: '',
      day,
      start: new Date(`${day}T09:00:00`).getTime(),
      minutes: 50,
      flow: 0,
    }));
    const input = { sessions: sessions as unknown as PortraitInput['sessions'] };
    expect(aspect(input, 'focus')).toMatchObject({ note: 'long', score: 50 / 300 });
    expect(fact(input, 'focus', 'focusPart')).toBe('morning');
    const contacts = [
      { day: today, personId: 'a' },
      { day: today, personId: 'a' },
      { day: addDays(today, -40), personId: 'b' },
    ];
    expect(aspect({ contacts }, 'people').facts.map((f) => f.value)).toEqual([2, 1]);
    expect(
      aspect({ readDays: [{ day: today }, { day: today }], books: [{ status: 'done', finishedOn: today }] }, 'reading').facts.map(
        (f) => f.value,
      ),
    ).toEqual([1, 1]);
  });
});
