import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY } from '../test/fixtures';
import { againstUsual, month, week, weekDays } from './board';

const row = (ago: number, n?: number) => ({ day: addDays(TODAY, -ago), n });

describe('the health charts', () => {
  it('gives a week ending today, with 0 where nothing was read', () => {
    expect(weekDays(TODAY)).toHaveLength(7);
    expect(weekDays(TODAY)[6]).toBe(TODAY);
    expect(week([row(0, 5), row(2), row(6, 9), row(7, 99), row(1, -1)], TODAY, (r) => r.n)).toEqual([9, 0, 0, 0, 0, 0, 5]);
  });

  it('gives a month of readings in order, without the gaps or the future', () => {
    expect(month([row(0, 3), row(29, 1), row(30, 99), row(5), row(10, 2), row(-1, 99)], TODAY, (r) => r.n)).toEqual([1, 2, 3]);
  });

  it('puts the usual in the middle and stays on the gauge', () => {
    expect(againstUsual(60, 60)).toBe(0.5);
    expect(againstUsual(69, 60)).toBeCloseTo(0.75);
    expect(againstUsual(200, 60)).toBe(1);
    expect(againstUsual(10, 60)).toBe(0);
  });
});
