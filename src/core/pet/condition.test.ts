import { describe, expect, it } from 'vitest';

import { normaliseDayLog, type DayLog } from '../daylog/daylog';
import { petCondition } from './condition';

const TODAY = '2026-12-17';
const log = (day: string, mood: number): DayLog => normaliseDayLog(day, { mood })!;

describe('petCondition', () => {
  it('follows the energy score', () => {
    expect(petCondition('high', [], TODAY)).toBe('lively');
    expect(petCondition('mid', [], TODAY)).toBe('steady');
    expect(petCondition('low', [], TODAY)).toBe('tired');
  });

  it('reads nothing into nothing', () => {
    expect(petCondition(null, [], TODAY)).toBe('steady');
  });

  it('stays close on a low day or after a few of them, whatever the score', () => {
    expect(petCondition('high', [log(TODAY, 2)], TODAY)).toBe('tender');
    expect(petCondition('high', [log('2026-12-16', 1), log('2026-12-15', 2)], TODAY)).toBe('tender');
  });

  it('lifts as soon as you say today is better', () => {
    expect(petCondition('high', [log(TODAY, 4), log('2026-12-16', 1), log('2026-12-15', 1)], TODAY)).toBe('lively');
  });
});
