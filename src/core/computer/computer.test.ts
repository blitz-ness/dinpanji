import { describe, expect, it } from 'vitest';

import type { DaySignals } from '../signals/signals';
import {
  computerRowId,
  computerTotals,
  computerUseByDay,
  longestStretch,
  normaliseComputerDay,
  withComputers,
  type ComputerDay,
} from './computer';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const span = (day: number, h1: number, m1: number, h2: number, m2: number, endDay = day) => ({
  start: at(day, h1, m1),
  end: at(endDay, h2, m2),
});

describe('normaliseComputerDay', () => {
  it('reads a good row and splits the id at the last bar', () => {
    expect(normaliseComputerDay('laptop|1|2026-12-14', { active: 200.4, late: 12, stretch: 95, name: '  Work laptop ' })).toEqual({
      device: 'laptop|1',
      day: '2026-12-14',
      active: 200,
      late: 12,
      stretch: 95,
      name: 'Work laptop',
    });
  });

  it('repairs bad cells and rejects unusable rows', () => {
    expect(normaliseComputerDay('a|2026-12-14', { active: 30, late: 'x', stretch: 900 })).toMatchObject({
      late: -1,
      stretch: 30,
      name: '',
    });
    expect(normaliseComputerDay('a|2026-12-14', { active: 30, late: -1 })?.late).toBe(-1);
    expect(normaliseComputerDay('a|2026-12-14', { active: -5 })).toBeNull();
    expect(normaliseComputerDay('a|2026-12-14', { active: 5000 })).toBeNull();
    expect(normaliseComputerDay('a|not-a-day', { active: 5 })).toBeNull();
    expect(normaliseComputerDay('2026-12-14', { active: 5 })).toBeNull();
    expect(computerRowId('a', '2026-12-14')).toBe('a|2026-12-14');
  });
});

describe('longestStretch', () => {
  it('joins runs split by short pauses and stops at a real break', () => {
    const spans = [span(14, 9, 0, 9, 40), span(14, 9, 43, 10, 30), span(14, 10, 40, 11, 0)];
    expect(longestStretch(spans, at(14, 0), at(15, 0))).toBe(90);
  });

  it('clips to the window', () => {
    expect(longestStretch([span(14, 23, 0, 1, 0, 15)], at(14, 0), at(15, 0))).toBe(60);
    expect(longestStretch([], at(14, 0), at(15, 0))).toBe(0);
  });
});

describe('computerUseByDay', () => {
  const spans = [span(13, 23, 30, 0, 30, 14), span(14, 9, 0, 11, 0), span(14, 13, 0, 13, 30)];

  it('adds up the day, the night before and the longest stretch', () => {
    const use = computerUseByDay(spans, ['2026-12-14'], at(1, 0));
    expect(use.get('2026-12-14')).toEqual({ active: 30 + 120 + 30, late: 60, stretch: 120 });
  });

  it('leaves a night before the companion started as not measured', () => {
    const use = computerUseByDay(spans, ['2026-12-14'], at(14, 8));
    expect(use.get('2026-12-14')?.late).toBe(-1);
  });
});

const row = (device: string, day: string, active: number, late: number, stretch = 0): ComputerDay => ({
  device,
  day,
  active,
  late,
  stretch,
  name: '',
});

describe('computerTotals', () => {
  it('adds minutes across computers and keeps the latest night and longest stretch', () => {
    const totals = computerTotals([row('a', '2026-12-14', 100, 10, 50), row('b', '2026-12-14', 60, -1, 70), row('a', '2026-12-13', 5, -1)]);
    expect(totals.get('2026-12-14')).toEqual({ active: 160, late: 10, stretch: 70, computers: 2 });
    expect(totals.get('2026-12-13')).toEqual({ active: 5, late: -1, stretch: 0, computers: 1 });
  });
});

describe('withComputers', () => {
  const phone: DaySignals = { day: '2026-12-14', restingHr: 60, hrv: 0, deep: 0, rem: 0, screen: 200, unlocks: 40, late: 5 };

  it('returns the signals as they are with no computer rows', () => {
    expect(withComputers([phone], [])).toEqual([phone]);
  });

  it('folds computer use in and makes late the larger of the two', () => {
    const out = withComputers([phone], [row('a', '2026-12-14', 120, 45, 80), row('a', '2026-12-12', 30, -1)]);
    expect(out.map((s) => s.day)).toEqual(['2026-12-12', '2026-12-14']);
    expect(out[1]).toMatchObject({ late: 45, phoneLate: 5, computer: 120, computerLate: 45, computerStretch: 80, screen: 200 });
    expect(out[0]).toMatchObject({ late: -1, phoneLate: -1, computer: 30, restingHr: 0 });
  });

  it('keeps a phone-only day untouched', () => {
    const other = { ...phone, day: '2026-12-10' };
    expect(withComputers([other], [row('a', '2026-12-14', 10, 0)])[0]).toEqual(other);
  });
});
