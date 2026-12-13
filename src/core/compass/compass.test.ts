import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { buildLogs } from '../habits/log';
import type { Habit } from '../habits/types';
import {
  aimFor,
  areaWeeks,
  cleanAimText,
  cleanEmoji,
  daysLeft,
  DEFAULT_AREA_EMOJI,
  isPeriodKey,
  MAX_AIM_LENGTH,
  normaliseAim,
  normaliseArea,
  periodBounds,
  periodKey,
  periodKind,
  quarterKey,
} from './compass';

const TODAY = '2026-12-13';

function habit(id: string, extra: Partial<Habit> = {}): Habit {
  return {
    id,
    name: id,
    kind: 'check',
    target: 1,
    unit: '',
    schedule: { type: 'daily' },
    startDay: '2026-01-01',
    archived: false,
    order: 0,
    ...extra,
  } as Habit;
}

describe('periods', () => {
  it('names years and quarters', () => {
    expect(quarterKey('2026-01-01')).toBe('2026-Q1');
    expect(quarterKey('2026-06-30')).toBe('2026-Q2');
    expect(quarterKey(TODAY)).toBe('2026-Q4');
    expect(periodKey('year', TODAY)).toBe('2026');
    expect(periodKind('2026')).toBe('year');
    expect(periodKind('2026-Q3')).toBe('quarter');
    expect(isPeriodKey('2026-Q5')).toBe(false);
    expect(isPeriodKey('26')).toBe(false);
  });

  it('knows where each period starts and ends', () => {
    expect(periodBounds('2026-Q4')).toEqual({ start: '2026-10-01', end: '2026-12-31' });
    expect(periodBounds('2028-Q1')).toEqual({ start: '2028-01-01', end: '2028-03-31' });
    expect(periodBounds('2026')).toEqual({ start: '2026-01-01', end: '2026-12-31' });
    expect(daysLeft('2026-Q4', TODAY)).toBe(19);
    expect(daysLeft('2026-Q3', TODAY)).toBe(0);
  });

  it('puts every day inside its own quarter', () => {
    fc.assert(
      fc.property(fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true }), (d) => {
        const day = d.toISOString().slice(0, 10);
        const { start, end } = periodBounds(quarterKey(day));
        expect(day >= start && day <= end).toBe(true);
      }),
    );
  });
});

describe('cleaning', () => {
  it('keeps the first symbol', () => {
    expect(cleanEmoji(' 🏃‍♀️ run')).toBe('🏃‍♀️');
    expect(cleanEmoji('')).toBe(DEFAULT_AREA_EMOJI);
    expect(cleanEmoji('Work')).toBe('W');
  });

  it('reads rows and drops broken ones', () => {
    expect(normaliseArea('a', { name: '  Health ', emoji: '💪', order: 2 })).toEqual({ id: 'a', name: 'Health', emoji: '💪', order: 2 });
    expect(normaliseArea('a', { name: '  ' })).toBeNull();
    expect(normaliseAim('2026-Q4', { text: 'Ship the app', areaId: 'a', doneAt: -1 })).toEqual({
      period: '2026-Q4',
      text: 'Ship the app',
      areaId: 'a',
      doneAt: 0,
    });
    expect(normaliseAim('later', { text: 'x' })).toBeNull();
    expect(cleanAimText('x'.repeat(500))).toHaveLength(MAX_AIM_LENGTH);
  });

  it('finds the aim for a period', () => {
    const aims = [{ period: '2026', text: 'a', areaId: '', doneAt: 0 }];
    expect(aimFor(aims, '2026')?.text).toBe('a');
    expect(aimFor(aims, '2026-Q4')).toBeNull();
  });
});

describe('areaWeeks', () => {
  it('counts linked habits done in the last seven days', () => {
    const areas = [
      { id: 'body', name: 'Body', emoji: '💪', order: 1 },
      { id: 'mind', name: 'Mind', emoji: '📚', order: 0 },
    ];
    const habits = [habit('run'), habit('read'), habit('old', { archived: true }), habit('free')];
    const links = new Map([
      ['run', 'body'],
      ['read', 'mind'],
      ['old', 'mind'],
      ['gone', 'body'],
    ]);
    const checkIns = [
      { habitId: 'run', day: TODAY, device: 'd', amount: 1, tiny: false, at: 1 },
      { habitId: 'run', day: '2026-12-10', device: 'd', amount: 1, tiny: false, at: 1 },
      { habitId: 'run', day: '2026-12-01', device: 'd', amount: 1, tiny: false, at: 1 },
      { habitId: 'old', day: TODAY, device: 'd', amount: 1, tiny: false, at: 1 },
    ];
    const weeks = areaWeeks(areas, habits, links, buildLogs(checkIns, []), TODAY);
    expect(weeks.map((w) => w.area.id)).toEqual(['mind', 'body']);
    expect(weeks[1]).toMatchObject({ done: 2, activeDays: 2 });
    expect(weeks[1]?.habits.map((h) => h.id)).toEqual(['run']);
    expect(weeks[0]).toMatchObject({ done: 0, activeDays: 0 });
    expect(weeks[0]?.habits.map((h) => h.id)).toEqual(['read']);
  });
});
