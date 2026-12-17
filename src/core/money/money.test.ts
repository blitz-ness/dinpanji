import { describe, expect, it } from 'vitest';

import { isMonthKey, monthDue, normaliseMoneyMonth, previousMonth, lifeMinutes, normalisePay, parseAmount } from './money';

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

describe('a price in hours of your life', () => {
  it('reads amounts the way people type them', () => {
    expect(['1,50,000', '৳ 2500.50', '২৫০০', ' 40 '].map(parseAmount)).toEqual([150000, 2500.5, 2500, 40]);
    for (const text of ['', 'abc', '-5', '1.2.3', '1e9', '.']) expect(parseAmount(text)).toBe(0);
  });

  it('takes only pay that can be divided', () => {
    expect(normalisePay({ month: 50000, hours: 200 })).toEqual({ month: 50000, hours: 200 });
    for (const bad of [null, 5, {}, { month: 0, hours: 5 }, { month: 5, hours: 0 }, { month: 5, hours: 900 }, { month: '5', hours: 5 }])
      expect(normalisePay(bad)).toBeNull();
  });

  it('turns a price into minutes of work', () => {
    const pay = { month: 50000, hours: 200 };
    expect(lifeMinutes(2500, pay)).toBe(600);
    expect(lifeMinutes(1, pay)).toBe(1);
    expect(lifeMinutes(0, pay)).toBe(0);
  });
});
