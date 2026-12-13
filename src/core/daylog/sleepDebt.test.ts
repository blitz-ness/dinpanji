import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY } from '../test/fixtures';
import type { DayLog } from './daylog';
import { napStillHelps, needForAge, sleepDebt } from './sleepDebt';

const night = (ago: number, sleep: number): DayLog => ({ day: addDays(TODAY, -ago), mood: 0, energy: 0, sleep, word: '' });
const nights = (count: number, sleep: number) => Array.from({ length: count }, (_, i) => night(i, sleep));

describe('sleep debt', () => {
  it('adds up a steady shortfall over 14 nights', () => {
    expect(sleepDebt(nights(14, 420), TODAY, 480)).toEqual({ minutes: 14 * 60, nights: 14 });
    // Nights older than two weeks don't count.
    expect(sleepDebt([...nights(14, 420), night(20, 0), night(15, 120)], TODAY, 480)!.minutes).toBe(14 * 60);
  });

  it('weighs recent nights more', () => {
    const recent = sleepDebt([night(0, 300), night(10, 480), night(11, 480)], TODAY, 480)!.minutes;
    const old = sleepDebt([night(12, 300), night(10, 480), night(11, 480)], TODAY, 480)!.minutes;
    expect(recent).toBeGreaterThan(old);
    // Last night is about 15% of the total weight.
    expect(recent).toBeGreaterThanOrEqual(0.15 * 14 * 180 - 15);
  });

  it('lets long nights pay back, but never below zero', () => {
    const short = sleepDebt([night(2, 360), night(1, 360), night(3, 360)], TODAY, 480)!.minutes;
    const paid = sleepDebt([night(2, 360), night(1, 360), night(3, 360), night(0, 600)], TODAY, 480)!.minutes;
    expect(paid).toBeLessThan(short);
    expect(sleepDebt(nights(5, 600), TODAY, 480)!.minutes).toBe(0);
  });

  it('needs three logged nights in the last two weeks', () => {
    expect(sleepDebt([night(0, 300), night(1, 300), night(15, 300)], TODAY, 480)).toBeNull();
    expect(sleepDebt([night(0, 300), night(1, 0), night(2, 300)], TODAY, 480)).toBeNull();
  });

  it('suggests a nap only in the early afternoon', () => {
    expect(napStillHelps(13)).toBe(true);
    expect(napStillHelps(16)).toBe(false);
    expect(napStillHelps(9)).toBe(false);
  });

  it('starts the need from age', () => {
    expect(needForAge(null)).toBe(480);
    expect(needForAge(16)).toBe(540);
    expect(needForAge(40)).toBe(480);
    expect(needForAge(70)).toBe(450);
  });
});
