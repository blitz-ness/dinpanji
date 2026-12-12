import { describe, expect, it } from 'vitest';

import { isPlannedOn, periodFor, rollingWindow } from './schedule';

describe('schedules', () => {
  it('plans weekdays only on chosen days', () => {
    const s = { type: 'weekdays' as const, days: [1, 3, 5] }; // Mon, Wed, Fri
    expect(isPlannedOn(s, '2026-12-07')).toBe(true); // Monday
    expect(isPlannedOn(s, '2026-12-08')).toBe(false); // Tuesday
  });

  it('treats flexible schedules as possible any day', () => {
    expect(isPlannedOn({ type: 'perWeek', times: 3 }, '2026-12-08')).toBe(true);
  });

  it('gives rolling windows', () => {
    expect(rollingWindow({ type: 'daily' })).toEqual({ days: 1, needed: 1 });
    expect(rollingWindow({ type: 'perWeek', times: 3 })).toEqual({ days: 7, needed: 3 });
    expect(rollingWindow({ type: 'everyNDays', days: 3 })).toEqual({ days: 3, needed: 1 });
  });

  it('finds the calendar period', () => {
    expect(periodFor({ type: 'daily' }, '2026-12-12', 1, '2026-01-01')).toBeNull();
    expect(periodFor({ type: 'perWeek', times: 3 }, '2026-12-12', 1, '2026-01-01')).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
      needed: 3,
    });
    expect(periodFor({ type: 'perMonth', times: 10 }, '2026-02-14', 1, '2026-01-01')).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
      needed: 10,
    });
    expect(periodFor({ type: 'everyNDays', days: 3 }, '2026-12-12', 1, '2026-12-05')).toEqual({
      start: '2026-12-11',
      end: '2026-12-13',
      needed: 1,
    });
  });
});
