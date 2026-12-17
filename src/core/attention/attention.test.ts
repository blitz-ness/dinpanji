import { describe, expect, it } from 'vitest';

import {
  attentionTraitDays,
  cleanPhoneLimit,
  normaliseAttentionDay,
  normaliseDistraction,
  offlineLeft,
  triggerCounts,
  weekKept,
} from './attention';

const TODAY = '2026-12-13';

describe('attention', () => {
  it('reads days and drops empty ones', () => {
    expect(normaliseAttentionDay(TODAY, { phoneLimit: 50, kept: 1, offlineStart: -1 })).toEqual({
      day: TODAY,
      phoneLimit: 50,
      kept: 1,
      offlineStart: -1,
      offlineMinutes: 60,
    });
    expect(normaliseAttentionDay(TODAY, { phoneLimit: 0, kept: 0, offlineStart: -1 })).toBeNull();
    expect(cleanPhoneLimit(0.2)).toBe(1);
    expect(cleanPhoneLimit(47)).toBe(47);
    expect(normaliseDistraction('x', { day: TODAY, trigger: 'bored', text: '  the  report ', at: 4 })).toEqual({
      id: 'x',
      day: TODAY,
      at: 4,
      trigger: 'bored',
      text: 'the report',
    });
    expect(normaliseDistraction('x', { day: TODAY, trigger: 'hungry' })).toBeNull();
  });

  it('knows when you are in the offline block', () => {
    const day = { day: TODAY, phoneLimit: 0, kept: 0 as const, offlineStart: 1200, offlineMinutes: 60 };
    expect(offlineLeft(day, 1199)).toBeNull();
    expect(offlineLeft(day, 1230)).toBe(30);
    expect(offlineLeft(day, 1260)).toBeNull();
  });

  it('counts the kept week, the triggers and the calm days', () => {
    const days = [
      { day: TODAY, phoneLimit: 60, kept: 1 as const, offlineStart: -1, offlineMinutes: 60 },
      { day: '2026-12-12', phoneLimit: 60, kept: 2 as const, offlineStart: -1, offlineMinutes: 60 },
      { day: '2026-12-11', phoneLimit: 60, kept: 0 as const, offlineStart: -1, offlineMinutes: 60 },
      { day: '2026-11-01', phoneLimit: 60, kept: 1 as const, offlineStart: -1, offlineMinutes: 60 },
    ];
    expect(weekKept(days, TODAY)).toEqual({ answered: 2, kept: 1 });
    expect(attentionTraitDays(days, TODAY)).toBe(2);
    const list = (['bored', 'stuck', 'bored'] as const).map((trigger, i) => ({ id: `${i}`, day: TODAY, at: i, trigger, text: '' }));
    expect(triggerCounts(list, TODAY)).toEqual([
      { trigger: 'bored', count: 2 },
      { trigger: 'stuck', count: 1 },
    ]);
  });
});
