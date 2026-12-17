import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import {
  bodyTraitDays,
  BREATH_PATTERN_KEYS,
  breathStep,
  cleanTarget,
  cycleSeconds,
  daysSinceRest,
  normaliseMove,
  strainCheck,
  weekMix,
  type Move,
} from './body';

const TODAY = '2026-12-13';
let n = 0;
const move = (day: string, kind: Move['kind'], minutes: number): Move => ({ id: `m${(n += 1)}`, day, kind, minutes, at: n });

describe('moves', () => {
  it('reads rows and drops broken ones', () => {
    expect(normaliseMove('a', { day: TODAY, kind: 'strength', minutes: 30.4, at: 5 })).toEqual({
      id: 'a',
      day: TODAY,
      kind: 'strength',
      minutes: 30,
      at: 5,
    });
    expect(normaliseMove('a', { day: TODAY, kind: 'yoga', minutes: 30 })).toBeNull();
    expect(normaliseMove('a', { day: TODAY, kind: 'mobility', minutes: 0 })).toBeNull();
    expect(cleanTarget('endurance', 5)).toBe(30);
    expect(cleanTarget('strength', 'x')).toBe(2);
  });

  it('adds up the week as minutes and days', () => {
    const list = [
      move(TODAY, 'endurance', 30),
      move('2026-12-08', 'endurance', 45),
      move('2026-12-06', 'endurance', 60),
      move(TODAY, 'strength', 20),
      move(TODAY, 'strength', 15),
      move('2026-12-10', 'strength', 30),
      move('2026-12-11', 'mobility', 10),
      move(TODAY, 'breath', 5),
    ];
    expect(weekMix(list, TODAY)).toEqual({ endurance: 75, strength: 2, mobility: 1, breath: 5 });
  });
});

describe('strainCheck', () => {
  it('reports a jump only against a real usual week', () => {
    const usual = [0, 7, 14, 21].map((d) => move(addDays(TODAY, -8 - d), 'endurance', 100));
    expect(strainCheck([...usual, move(TODAY, 'endurance', 160)], TODAY, null).level).toBe('jump');
    expect(strainCheck([...usual, move(TODAY, 'endurance', 120)], TODAY, null).level).toBe('steady');
    expect(strainCheck([move(TODAY, 'endurance', 300)], TODAY, null)).toEqual({ week: 300, usual: 0, level: 'steady', tired: false });
    expect(strainCheck([], TODAY, 330)).toMatchObject({ level: 'quiet', tired: true });
  });

  it('counts days since the last rest', () => {
    expect(daysSinceRest(['2026-12-10', '2026-12-01'], TODAY)).toBe(3);
    expect(daysSinceRest(['2026-10-01'], TODAY)).toBeNull();
  });
});

describe('breathStep', () => {
  it('walks through the phases', () => {
    expect(breathStep('box', 0)).toEqual({ phase: 'in', secondsLeft: 4, progress: 0, cycles: 0 });
    expect(breathStep('box', 5000)).toMatchObject({ phase: 'hold', secondsLeft: 3, cycles: 0 });
    expect(breathStep('slow', 9000)).toMatchObject({ phase: 'out', secondsLeft: 1 });
    expect(breathStep('slow', 10_000)).toMatchObject({ phase: 'in', cycles: 1 });
    expect(breathStep('sigh', 2500)).toMatchObject({ phase: 'topUp', secondsLeft: 1 });
    expect(breathStep('even', 6000)).toMatchObject({ phase: 'out', secondsLeft: 5 });
    expect(cycleSeconds('relax')).toBe(19);
  });

  it('always stays within a phase', () => {
    fc.assert(
      fc.property(fc.constantFrom(...BREATH_PATTERN_KEYS), fc.integer({ min: 0, max: 3_600_000 }), (p, t) => {
        const s = breathStep(p, t);
        expect(s.progress).toBeGreaterThanOrEqual(0);
        expect(s.progress).toBeLessThan(1);
        expect(s.secondsLeft).toBeGreaterThanOrEqual(1);
        expect(s.cycles).toBe(Math.floor(t / (cycleSeconds(p) * 1000)));
      }),
    );
  });
});

describe('quiet time', () => {
  it('counts as calm, never as exercise or strain', () => {
    const moves: Move[] = [{ id: 'q', day: '2026-12-12', kind: 'quiet', minutes: 10, at: 1 }];
    expect(normaliseMove('q', { ...moves[0] })).toEqual(moves[0]);
    expect(weekMix(moves, '2026-12-12')).toEqual({ endurance: 0, strength: 0, mobility: 0, breath: 0 });
    expect(strainCheck(moves, '2026-12-12', null).week).toBe(0);
    expect([...bodyTraitDays(moves, '2026-12-12')]).toEqual([['calm', 1]]);
  });
});
