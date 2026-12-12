import { describe, expect, it } from 'vitest';

import {
  addDays,
  dateOf,
  dayKey,
  dayRange,
  daysBetween,
  daysInMonth,
  isDayKey,
  startOfMonth,
  startOfWeek,
  weekday,
} from './dates';

describe('dates', () => {
  it('formats a local day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('round-trips through dateOf', () => {
    expect(dayKey(dateOf('2028-02-29'))).toBe('2028-02-29');
  });

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts days between', () => {
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(daysBetween('2026-01-10', '2026-01-01')).toBe(-9);
  });

  it('knows weekdays and week starts', () => {
    expect(weekday('2026-12-12')).toBe(6); // Saturday
    expect(startOfWeek('2026-12-12', 1)).toBe('2026-12-07'); // Monday
    expect(startOfWeek('2026-12-12', 6)).toBe('2026-12-12'); // Saturday
    expect(startOfWeek('2026-12-12', 0)).toBe('2026-12-06'); // Sunday
  });

  it('knows month lengths', () => {
    expect(daysInMonth('2028-02-10')).toBe(29);
    expect(daysInMonth('2026-02-10')).toBe(28);
    expect(daysInMonth('2026-12-12')).toBe(31);
    expect(startOfMonth('2026-12-12')).toBe('2026-12-01');
  });

  it('validates day keys', () => {
    expect(isDayKey('2026-12-12')).toBe(true);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-1-1')).toBe(false);
    expect(isDayKey(20261212)).toBe(false);
  });

  it('builds ranges', () => {
    expect(dayRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dayRange('2026-12-30', '2026-12-29')).toEqual([]);
  });
});
