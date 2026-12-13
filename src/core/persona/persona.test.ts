import { describe, expect, it } from 'vitest';

import { buildLogs } from '../habits/log';
import { checkIn, habit, TODAY } from '../test/fixtures';
import { addDays, dateOf, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { learn, refine, type LearnInput } from './learn';
import { cleanSleepNeed, DEFAULT_PERSONA, normalisePersona, parsePersona } from './persona';
import { areasFor, fromMinutes, limitFor, timeAt, toMinutes } from './setup';

/** A timestamp on `day` at a local time. */
function at(day: DayKey, h: number, m = 0): number {
  const d = dateOf(day);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

function input(over: Partial<LearnInput> = {}): LearnInput {
  const habits = over.habits ?? [habit()];
  const checkIns = over.checkIns ?? [];
  return { habits, checkIns, logs: buildLogs(checkIns, []), sessions: [], dayLogs: [], today: TODAY, ...over };
}

describe('persona', () => {
  it('fills in anything missing or wrong', () => {
    expect(normalisePersona(null)).toBeNull();
    const p = normalisePersona({
      wake: '25:00',
      goals: ['focus', 'nope', 'focus', 'calm', 'sleep', 'money'],
      pace: 'fast',
      sleepNeed: 1000,
    })!;
    expect(p.wake).toBe(DEFAULT_PERSONA.wake);
    expect(p.goals).toEqual(['focus', 'calm', 'sleep']);
    expect(p.pace).toBe('gentle');
    expect(p.sleepNeed).toBe(600);
    expect(p.needLearned).toBe(0);
    expect(p.autoTimes).toBe(true);
    expect(parsePersona('{bad')).toBeNull();
    expect(parsePersona(JSON.stringify({ ...DEFAULT_PERSONA, autoTimes: false }))!.autoTimes).toBe(false);
  });

  it('keeps reminder moves that make sense', () => {
    const p = normalisePersona({
      moves: [
        { habitId: 'h1', from: '', to: '07:30', day: TODAY },
        { habitId: 'h2', from: 'x', to: '07:30', day: TODAY },
      ],
    })!;
    expect(p.moves).toEqual([{ habitId: 'h1', from: '', to: '07:30', day: TODAY }]);
  });

  it('rounds the sleep need to half hours between 7 and 9 hours', () => {
    expect(cleanSleepNeed(455)).toBe(450);
    expect(cleanSleepNeed(300)).toBe(420);
    expect(cleanSleepNeed('8h')).toBe(480);
  });

  it('works out times from the day', () => {
    expect(toMinutes('06:30')).toBe(390);
    expect(fromMinutes(-30)).toBe('23:30');
    const p = { ...DEFAULT_PERSONA, wake: '06:00', sleep: '00:30' };
    expect(timeAt(p, 'wake', 10)).toBe('06:10');
    expect(timeAt(p, 'best')).toBe('07:30');
    expect(timeAt(p, 'bed', -60)).toBe('23:30');
    expect(timeAt({ ...p, best: 'afternoon' }, 'best')).toBe('14:00');
    expect(timeAt({ ...p, day: 'study' }, 'workEnd')).toBe('18:00');
  });

  it('picks areas and a habit limit', () => {
    expect(areasFor({ ...DEFAULT_PERSONA, goals: ['health', 'money'], day: 'home' })).toEqual(['dayLog', 'compass', 'body', 'money']);
    expect(areasFor({ ...DEFAULT_PERSONA, goals: [], day: 'study' })).toEqual(['plan']);
    expect(limitFor('gentle')).toBe(3);
    expect(limitFor('steady')).toBe(5);
  });
});

describe('learning', () => {
  it('finds when the day starts and ends from check-ins made on the day', () => {
    const checkIns = [];
    for (let i = 1; i <= 8; i++) {
      const day = addDays(TODAY, -i);
      checkIns.push(checkIn(day, 1, { at: at(day, 6, 50) }), checkIn(day, 1, { habitId: 'h2', at: at(day, 21, 40) }));
    }
    // Filled in the next morning: says nothing about the day's shape.
    checkIns.push(checkIn(addDays(TODAY, -9), 1, { at: at(addDays(TODAY, -8), 5, 0) }));
    const found = learn(input({ checkIns }));
    expect(found.find((i) => i.kind === 'start')).toMatchObject({ time: '06:50', days: 8 });
    expect(found.find((i) => i.kind === 'end')).toMatchObject({ time: '21:40' });
    const refined = refine(DEFAULT_PERSONA, found);
    expect(refined.wake).toBe('06:35');
    expect(refine({ ...DEFAULT_PERSONA, ignored: ['start'] }, found).wake).toBe(DEFAULT_PERSONA.wake);
  });

  it('needs a week of days before trusting the start', () => {
    const day = addDays(TODAY, -1);
    expect(learn(input({ checkIns: [checkIn(day, 1, { at: at(day, 7) })] }))).toEqual([]);
  });

  it('notices a weekday that is much harder for a habit', () => {
    const checkIns = [];
    for (let i = 1; i <= 28; i++) {
      const day = addDays(TODAY, -i);
      // TODAY is a Saturday, so -7, -14 ... are Saturdays too: skip those.
      if (i % 7 !== 0) checkIns.push(checkIn(day));
    }
    const found = learn(input({ checkIns }));
    expect(found.find((i) => i.kind === 'slip')).toMatchObject({ id: 'slip:h1', weekday: 6, rate: 0 });
  });

  it('notices leaning on tiny versions and moves to a gentle pace', () => {
    const h = habit({ tiny: 'one page' });
    const checkIns = Array.from({ length: 12 }, (_, i) => checkIn(addDays(TODAY, -i - 1), 1, { tiny: i % 2 === 0 }));
    const found = learn(input({ habits: [h], checkIns }));
    expect(found.find((i) => i.kind === 'tiny')).toMatchObject({ share: 0.5 });
    expect(refine({ ...DEFAULT_PERSONA, pace: 'steady' }, found).pace).toBe('gentle');
  });

  it('learns the focus hours and the sleep need', () => {
    const sessions = Array.from({ length: 6 }, (_, i) => {
      const day = addDays(TODAY, -i - 1);
      return { id: `a|${i}`, habitId: '', day, start: at(day, 15), minutes: 50, device: 'a', flow: 4 };
    });
    const dayLogs: DayLog[] = Array.from({ length: 6 }, (_, i) => ({
      day: addDays(TODAY, -i - 1),
      mood: 4,
      energy: 4,
      sleep: 450,
      word: '',
    }));
    const found = learn(input({ sessions, dayLogs }));
    expect(found.find((i) => i.kind === 'focus')).toMatchObject({ part: 'afternoon', sessions: 6 });
    expect(found.find((i) => i.kind === 'need')).toMatchObject({ minutes: 450 });
    const refined = refine(DEFAULT_PERSONA, found);
    expect(refined.best).toBe('afternoon');
    expect(refined.sleepNeed).toBe(450);
  });

  it('notices which weekdays bring the most and least energy', () => {
    const dayLogs: DayLog[] = [];
    for (let i = 1; i <= 21; i++) {
      const day = addDays(TODAY, -i);
      const w = dateOf(day).getDay();
      dayLogs.push({ day, mood: 3, energy: w === 5 ? 5 : w === 0 ? 2 : 3, sleep: 0, word: '' });
    }
    expect(learn(input({ dayLogs })).find((i) => i.kind === 'energy')).toMatchObject({ best: 5, worst: 0 });
  });
});

describe('learning about sleep', () => {
  const log = (ago: number, sleep: number, energy = 3): DayLog => ({ day: addDays(TODAY, -ago), mood: 3, energy, sleep, word: '' });

  it('reads the need from catch-up nights after short ones', () => {
    const dayLogs: DayLog[] = [];
    // Three rounds of two short nights and one catch-up night.
    for (const start of [30, 20, 10]) dayLogs.push(log(start, 330), log(start - 1, 330), log(start - 2, 540));
    const found = learn(input({ dayLogs, sleepNeed: 480 }));
    expect(found.find((i) => i.kind === 'rebound')).toMatchObject({ minutes: 540, times: 3 });
    expect(refine(DEFAULT_PERSONA, found).sleepNeed).toBe(510);
  });

  it('notices lower energy after short nights', () => {
    const dayLogs = [...[1, 2, 3, 4].map((i) => log(i, 330, 2)), ...[5, 6, 7, 8].map((i) => log(i, 480, 4))];
    expect(learn(input({ dayLogs, sleepNeed: 480 })).find((i) => i.kind === 'shortLow')).toMatchObject({ low: 2, others: 4 });
  });

  it('notices a week with much more movement than usual', () => {
    const moves = [
      ...[2, 3, 4].map((i) => ({ id: `m${i}`, day: addDays(TODAY, -i), kind: 'endurance' as const, minutes: 60, at: 0 })),
      ...[10, 17, 24, 31].map((i) => ({ id: `o${i}`, day: addDays(TODAY, -i), kind: 'endurance' as const, minutes: 90, at: 0 })),
    ];
    expect(learn(input({ moves })).find((i) => i.kind === 'active')).toMatchObject({ minutes: 180, usual: 90 });
  });
});

describe('learning from watch and phone signals', () => {
  it('notices lower energy after late nights on the phone', () => {
    const dayLogs: DayLog[] = [];
    const signals = [];
    for (let i = 1; i <= 20; i++) {
      const day = addDays(TODAY, -i);
      const late = i % 2 === 0;
      dayLogs.push({ day, mood: 3, energy: late ? 2 : 4, sleep: 0, word: '' });
      signals.push({ day, restingHr: 0, hrv: 0, deep: 0, rem: 0, screen: 0, unlocks: 0, late: late ? 60 : 0 });
    }
    const found = learn({ habits: [], checkIns: [], logs: new Map(), sessions: [], dayLogs, signals, today: TODAY });
    expect(found.find((i) => i.kind === 'lateLow')).toMatchObject({ low: 2, others: 4 });
    expect(found.some((i) => i.kind === 'hrvLow')).toBe(false);
  });
});
