import { describe, expect, it } from 'vitest';

import { addDays, type DayKey } from '../dates';
import {
  bestSoFar,
  chooseToday,
  defaultWord,
  forgetMissing,
  latestPick,
  outcome,
  parseLearnState,
  pickOn,
  sampleBeta,
  settle,
  wordsFor,
  type DayFacts,
  type LearnState,
} from './learn';

/** A small seeded generator, so the tests are repeatable. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const parts = { cue: 'pour my tea', identity: '', reason: '' };
const empty: LearnState = { habits: {} };
const day0 = '2026-12-01' as DayKey;

describe('wordsFor', () => {
  it('offers only wordings the habit has the parts for', () => {
    expect(wordsFor({ cue: '', identity: '', reason: '' }, 'kept')).toEqual(['tiny', 'start']);
    expect(wordsFor({ cue: 'x', identity: 'a reader', reason: 'calm' }, 'missed')).toEqual([
      'tiny',
      'cue',
      'identity',
      'why',
      'neverTwice',
      'start',
    ]);
  });
  it('starts from the cue when there is one', () => {
    expect(defaultWord(parts)).toBe('cue');
    expect(defaultWord({ cue: ' ', identity: '', reason: '' })).toBe('tiny');
  });
});

describe('outcome', () => {
  const f = (o: Partial<DayFacts>): DayFacts => ({ fires: true, skip: false, done: true, doneAt: 480, ...o });
  it('counts a check-in soon after the reminder as a success', () => {
    expect(outcome(f({ doneAt: 470 }), 450)).toBe(1);
  });
  it('counts a miss or a much later check-in as a failure', () => {
    expect(outcome(f({ done: false, doneAt: null }), 450)).toBe(0);
    expect(outcome(f({ doneAt: 450 + 181 }), 450)).toBe(0);
  });
  it('learns nothing when already done, resting or not reminded', () => {
    expect(outcome(f({ doneAt: 400 }), 450)).toBeNull();
    expect(outcome(f({ skip: true }), 450)).toBeNull();
    expect(outcome(f({ fires: false }), 450)).toBeNull();
  });
});

describe('sampleBeta', () => {
  it('has the right mean', () => {
    const r = seeded(7);
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += sampleBeta(8, 2, r);
    expect(sum / 4000).toBeCloseTo(0.8, 1);
    let small = 0;
    for (let i = 0; i < 4000; i++) small += sampleBeta(0.5, 0.5, r);
    expect(small / 4000).toBeCloseTo(0.5, 1);
  });
});

describe('chooseToday', () => {
  it('chooses once a day and starts today when the reminder is still to come', () => {
    const s1 = chooseToday(empty, 'h', parts, 'kept', 8 * 60, day0, 6 * 60, seeded(1));
    const p = latestPick(s1.habits.h)!;
    expect(p.from).toBe(day0);
    expect(p.chosen).toBe(day0);
    expect(chooseToday(s1, 'h', parts, 'kept', 8 * 60, day0, 6 * 60, seeded(2))).toBe(s1);
  });
  it('starts tomorrow when today’s reminder has passed', () => {
    const s1 = chooseToday(empty, 'h', parts, 'kept', 8 * 60, day0, 12 * 60, seeded(1));
    expect(latestPick(s1.habits.h)!.from).toBe(addDays(day0, 1));
  });
  it('never offers never-miss-twice after a kept day', () => {
    let s = empty;
    for (let i = 0; i < 40; i++) {
      s = chooseToday(s, 'h', { cue: '', identity: '', reason: '' }, 'kept', 480, addDays(day0, i), 0, seeded(i));
      expect(latestPick(s.habits.h)!.word).not.toBe('neverTwice');
    }
  });
  it('keeps about a month of choices', () => {
    let s = empty;
    for (let i = 0; i < 60; i++) s = chooseToday(s, 'h', parts, 'kept', 480, addDays(day0, i), 0, seeded(i));
    expect(s.habits.h!.picks.length).toBeLessThanOrEqual(32);
    expect(pickOn(s.habits.h, addDays(day0, 29))).not.toBeNull();
  });
});

describe('learning', () => {
  it('moves towards the time and wording that work', () => {
    // This person checks in at 07:20 at the latest, so a 07:30 reminder or later is too late,
    // and they only respond to the identity wording.
    const p = { cue: '', identity: 'a runner', reason: '' };
    const base = 7 * 60 + 15;
    let s = empty;
    const picksByDay = new Map<DayKey, { offset: number; word: string }>();
    for (let i = 0; i < 120; i++) {
      const today = addDays(day0, i);
      s = settle(s, 'h', base, today, (day) => {
        const pick = picksByDay.get(day) ?? pickOn(s.habits.h, day)!;
        const fire = base + pick.offset;
        const works = fire <= 7 * 60 && pick.word === 'identity';
        return { fires: true, skip: false, done: works, doneAt: works ? fire + 10 : null };
      });
      s = chooseToday(s, 'h', p, 'kept', base, today, 0, seeded(100 + i));
      picksByDay.set(today, pickOn(s.habits.h, today)!);
    }
    const best = bestSoFar(s.habits.h)!;
    expect(best.offset).toBeLessThanOrEqual(-15);
    expect(best.word).toBe('identity');
    // In the last three weeks it mostly picks what works.
    let good = 0;
    for (let i = 99; i < 120; i++) {
      const pk = picksByDay.get(addDays(day0, i))!;
      if (pk.offset <= -15 && pk.word === 'identity') good++;
    }
    expect(good).toBeGreaterThanOrEqual(12);
  });

  it('settles each day once', () => {
    let s = chooseToday(empty, 'h', parts, 'kept', 480, day0, 0, seeded(3));
    const facts = (): DayFacts => ({ fires: true, skip: false, done: false, doneAt: null });
    s = settle(s, 'h', 480, addDays(day0, 3), facts);
    s = settle(s, 'h', 480, addDays(day0, 3), facts);
    const t = Object.values(s.habits.h!.time.kept).reduce((n, x) => n + x![0] + x![1], 0);
    expect(t).toBe(3);
  });
});

describe('parseLearnState', () => {
  it('round-trips and repairs bad data', () => {
    const s = chooseToday(empty, 'h', parts, 'kept', 480, day0, 0, seeded(3));
    expect(parseLearnState(JSON.stringify(s))).toEqual(s);
    expect(parseLearnState('{oops')).toEqual(empty);
    const bad = parseLearnState(
      JSON.stringify({ habits: { h: { time: { kept: { '0': [1, -2], '15': [2, 1] } }, picks: [{ from: 'x' }], settled: 3 } } }),
    );
    expect(bad.habits.h).toEqual({
      time: { kept: { '15': [2, 1] }, missed: {} },
      word: { kept: {}, missed: {} },
      picks: [],
      settled: null,
    });
  });
  it('forgets deleted habits', () => {
    const s = chooseToday(empty, 'h', parts, 'kept', 480, day0, 0, seeded(3));
    expect(forgetMissing(s, new Set()).habits).toEqual({});
    expect(forgetMissing(s, new Set(['h']))).toBe(s);
  });
});
