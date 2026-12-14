import { describe, expect, it } from 'vitest';

import {
  burnoutLevel,
  cbiScore,
  checkState,
  checksToPrune,
  CHECKS_KEEP,
  emptyAnswers,
  itemScale,
  normaliseAnswers,
  normaliseCheck,
  normaliseDrained,
  recentDrained,
  scoreChange,
  type BurnoutCheck,
} from './cbi';
import { addDays } from '../dates';

const DAY = '2026-12-14';

describe('cbiScore', () => {
  it('averages the answers with the last question reversed', () => {
    // Six answers of "often" (75) and "often" enough energy (75 reversed to 25).
    expect(cbiScore([1, 1, 1, 1, 1, 1, 1])).toBeCloseTo((75 * 6 + 25) / 7);
    // All strongest: 100 on six, and "always" enough energy is 0.
    expect(cbiScore([0, 0, 0, 0, 0, 0, 0])).toBeCloseTo(600 / 7);
    // All weakest: 0 on six, and "never" enough energy is 100.
    expect(cbiScore([4, 4, 4, 4, 4, 4, 4])).toBeCloseTo(100 / 7);
  });

  it('needs four answers', () => {
    expect(cbiScore([0, 0, 0, null, null, null, null])).toBeNull();
    expect(cbiScore([0, 0, 0, 0, null, null, null])).toBe(100);
  });
});

describe('burnoutLevel', () => {
  it('uses the PUMA bands', () => {
    expect(burnoutLevel(49.9)).toBe('low');
    expect(burnoutLevel(50)).toBe('moderate');
    expect(burnoutLevel(75)).toBe('high');
    expect(burnoutLevel(100)).toBe('severe');
  });
});

describe('itemScale', () => {
  it('asks the first three by degree and the rest by frequency', () => {
    expect(itemScale('exhausting')).toBe('degree');
    expect(itemScale('frustrating')).toBe('degree');
    expect(itemScale('wornOut')).toBe('often');
    expect(itemScale('energy')).toBe('often');
  });
});

describe('normalise', () => {
  it('repairs bad answers', () => {
    expect(normaliseAnswers('[0, 9, "x", 2.5, 4]')).toEqual([0, null, null, null, 4, null, null]);
    expect(normaliseAnswers('not json')).toEqual(emptyAnswers());
    expect(normaliseCheck('nope', { answers: '[0]' })).toBeNull();
    expect(normaliseCheck(DAY, { answers: '[]' })).toBeNull();
    expect(normaliseCheck(DAY, { answers: '[1,1,1,1]' })?.answers).toEqual([1, 1, 1, 1, null, null, null]);
    expect(normaliseDrained(DAY, { level: 3 })).toEqual({ day: DAY, level: 3 });
    expect(normaliseDrained(DAY, { level: 5 })).toBeNull();
  });
});

describe('checkState', () => {
  const check = (day: string, answer: number): BurnoutCheck => ({ day, answers: Array(7).fill(answer) });

  it('is due with no checks', () => {
    expect(checkState([], DAY)).toMatchObject({ due: true, last: null, count: 0 });
  });

  it('is due again a week later, or a day early', () => {
    const checks = [check(addDays(DAY, -3), 2)];
    expect(checkState(checks, DAY).due).toBe(false);
    expect(checkState(checks, addDays(DAY, 3)).due).toBe(true);
    expect(checkState(checks, addDays(DAY, 4)).next).toBe(addDays(DAY, 4));
  });

  it('is not due on the day of a check', () => {
    expect(checkState([check(DAY, 2)], DAY).due).toBe(false);
  });

  it('gives the change since the check before', () => {
    const checks = [check(addDays(DAY, -7), 2), check(DAY, 1)];
    expect(scoreChange(checks, DAY)).toBeCloseTo((75 * 6 + 25) / 7 - (50 * 6 + 50) / 7);
  });
});

describe('pruning and drained', () => {
  it('keeps the newest checks', () => {
    const checks = Array.from({ length: CHECKS_KEEP + 2 }, (_, i) => ({ day: addDays(DAY, -i * 7), answers: Array(7).fill(1) }));
    expect(checksToPrune(checks)).toEqual([addDays(DAY, -(CHECKS_KEEP + 1) * 7), addDays(DAY, -CHECKS_KEEP * 7)]);
  });

  it('averages the last week of drained taps', () => {
    const days = [
      { day: DAY, level: 4 },
      { day: addDays(DAY, -2), level: 2 },
      { day: addDays(DAY, -9), level: 0 },
    ];
    expect(recentDrained(days, DAY)).toBe(3);
    expect(recentDrained([], DAY)).toBeNull();
  });
});
