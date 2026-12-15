import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { chargeDots, habitBars, healthTrend, rangeRate } from './trends';

const today = '2026-12-15';
const days = (n: number, done: number, planned: number) =>
  Array.from({ length: n }, (_, i) => ({ day: addDays(today, i - n + 1), done, planned }));

describe('habit bars and rates', () => {
  it('makes a bar per day for a week and per four weeks for a year', () => {
    expect(habitBars(days(7, 1, 2), 'week')).toHaveLength(7);
    const year = habitBars(days(364, 1, 2), 'year');
    expect(year).toHaveLength(13);
    expect(year[0]).toMatchObject({ done: 28, planned: 56, rate: 0.5 });
    expect(habitBars(days(1, 0, 0), 'week')[0]?.rate).toBeNull();
  });
  it('compares with the range before', () => {
    const list = [...days(7, 1, 4).map((d) => ({ ...d, day: addDays(d.day, -7) })), ...days(7, 3, 4)];
    const r = rangeRate(list, 'week');
    expect(r.rate).toBe(0.75);
    expect(r.change).toBe(0.5);
    expect(rangeRate(days(7, 1, 2), 'week').change).toBeNull();
  });
});

describe('health trends', () => {
  const series = (recent: number, usual: number) => {
    const m = new Map<string, number>();
    for (let i = 0; i < 60; i++) m.set(addDays(today, -i), i < 7 ? recent : usual);
    return m;
  };
  it('reads up, down and flat against the 90-day average', () => {
    expect(healthTrend('steps', series(9000, 6000), today)?.direction).toBe('up');
    expect(healthTrend('sleep', series(380, 450), today)?.direction).toBe('down');
    expect(healthTrend('weight', series(70, 70), today)?.direction).toBe('flat');
  });
  it('needs enough readings', () => {
    expect(healthTrend('steps', new Map([[today, 5000]]), today)).toBeNull();
  });
});

describe('charge dots', () => {
  it('averages four weeks for a year and keeps days otherwise', () => {
    expect(chargeDots([80, null, 60], 'week')).toEqual([80, null, 60]);
    expect(chargeDots([...Array(28).fill(80), ...Array(28).fill(null)], 'year')).toEqual([80, null]);
  });
});
