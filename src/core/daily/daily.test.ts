import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { carryOver, cleanDailyText, dailyStats, MAX_DAILY_LENGTH, normaliseDaily, type DailyOne } from './daily';

const TODAY = '2026-12-13';
const one = (day: string, done = false, frog = false): DailyOne => ({ day, text: `Task ${day}`, frog, doneAt: done ? 1 : 0 });

describe('normaliseDaily', () => {
  it('reads a good row and repairs bad cells', () => {
    expect(normaliseDaily(TODAY, { text: '  Write the report ', frog: true, doneAt: 5 })).toEqual({
      day: TODAY,
      text: 'Write the report',
      frog: true,
      doneAt: 5,
    });
    expect(normaliseDaily(TODAY, { text: 'x', frog: 'yes', doneAt: -3 })).toEqual({ day: TODAY, text: 'x', frog: false, doneAt: 0 });
    expect(normaliseDaily('not-a-day', { text: 'x' })).toBeNull();
    expect(normaliseDaily(TODAY, { text: '   ' })).toBeNull();
    expect(normaliseDaily(TODAY, { text: 'y'.repeat(500) })?.text).toHaveLength(MAX_DAILY_LENGTH);
  });

  it('cleans typed text', () => {
    expect(cleanDailyText('  call\n the   bank ')).toBe('call the bank');
  });
});

describe('carryOver', () => {
  it('offers the newest unfinished one thing from the last few days', () => {
    const list = [one('2026-12-10'), one('2026-12-11'), one('2026-12-12', true)];
    expect(carryOver(list, TODAY)?.day).toBe('2026-12-11');
  });

  it('skips old, done and today', () => {
    expect(carryOver([one('2026-12-01'), one('2026-12-12', true), one(TODAY)], TODAY)).toBeNull();
  });
});

describe('dailyStats', () => {
  it('counts the week, frogs and the run', () => {
    const list = [one('2026-12-09', true), one('2026-12-10'), one('2026-12-11', true, true), one('2026-12-12', true), one(TODAY)];
    expect(dailyStats(list, TODAY)).toEqual({ doneThisWeek: 3, pickedThisWeek: 5, run: 2, frogsThisWeek: 1 });
  });

  it('counts today in the run once it is done', () => {
    expect(dailyStats([one('2026-12-12', true), one(TODAY, true)], TODAY).run).toBe(2);
  });

  it('never counts more done days than picked days, or more than 7', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -20, max: 5 }), fc.boolean(), fc.boolean())), (raw) => {
        const list = raw.map(([offset, done, frog]) => one(addDays(TODAY, offset), done, frog));
        const s = dailyStats(list, TODAY);
        expect(s.doneThisWeek).toBeLessThanOrEqual(s.pickedThisWeek);
        expect(s.pickedThisWeek).toBeLessThanOrEqual(7);
        expect(s.frogsThisWeek).toBeLessThanOrEqual(s.doneThisWeek);
        expect(s.run).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});
