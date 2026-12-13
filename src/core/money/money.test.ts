import { describe, expect, it } from 'vitest';

import { isMonthKey, monthDue, normaliseMoneyMonth, previousMonth } from './money';

describe('money, lightly', () => {
  it('reads months and keeps only written ones', () => {
    expect(isMonthKey('2026-12')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(previousMonth('2026-01')).toBe('2025-12');
    expect(normaliseMoneyMonth('2026-11', { well: '  books ', regret: 1 })).toEqual({
      month: '2026-11',
      well: 'books',
      regret: '',
      change: '',
    });
    expect(normaliseMoneyMonth('2026-11', { well: ' ' })).toBeNull();
  });

  it('offers the look back at the turn of the month', () => {
    const none = new Set<string>();
    expect(monthDue('2026-12-13', none)).toBeNull();
    expect(monthDue('2026-12-30', none)).toBe('2026-12');
    expect(monthDue('2026-12-29', none)).toBeNull();
    expect(monthDue('2027-01-07', none)).toBe('2026-12');
    expect(monthDue('2027-01-08', none)).toBeNull();
    expect(monthDue('2026-03-02', new Set(['2026-02']))).toBeNull();
    expect(monthDue('2028-02-28', none)).toBe('2028-02');
  });
});
