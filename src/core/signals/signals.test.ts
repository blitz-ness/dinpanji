import { describe, expect, it } from 'vitest';
import { addDays } from '../dates';
import { TODAY } from '../test/fixtures';
import { baseline, bodyState, cleanSignal, normaliseSignals, phoneUseByDay, stageMinutes, strained, type DaySignals } from './signals';

function row(day: string, fields: Partial<DaySignals>): DaySignals {
  return { day, restingHr: 0, hrv: 0, deep: 0, rem: 0, screen: 0, unlocks: 0, late: -1, ...fields };
}

const at = (day: string, hour: number, minute = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!, hour, minute).getTime();
};

describe('signals', () => {
  it('keeps values in range and marks unread late use', () => {
    expect(cleanSignal('restingHr', 61.6)).toBe(62);
    expect(cleanSignal('hrv', 900)).toBe(0);
    expect(cleanSignal('late', 0)).toBe(0);
    expect(cleanSignal('late', undefined)).toBe(-1);
    expect(normaliseSignals(TODAY, {})).toBeNull();
    expect(normaliseSignals(TODAY, { late: 0 })?.late).toBe(0);
  });

  it('needs a week of readings for a baseline', () => {
    const days = (n: number) => Array.from({ length: n }, (_, i) => row(addDays(TODAY, -i - 1), { hrv: 50 + i }));
    expect(baseline(days(6), TODAY, 'hrv')).toBeNull();
    expect(baseline(days(7), TODAY, 'hrv')).toBe(53);
  });

  it('flags a strained day from low HRV or a raised resting heart rate', () => {
    const past = Array.from({ length: 10 }, (_, i) => row(addDays(TODAY, -i - 1), { hrv: 60, restingHr: 58 }));
    expect(strained(bodyState([...past, row(TODAY, { hrv: 45 })], TODAY))).toBe(true);
    expect(strained(bodyState([...past, row(TODAY, { restingHr: 64 })], TODAY))).toBe(true);
    expect(strained(bodyState([...past, row(TODAY, { hrv: 58, restingHr: 59 })], TODAY))).toBe(false);
  });

  it('works out screen time, unlocks and late-night use per day', () => {
    const y = addDays(TODAY, -1);
    const spans = [
      { start: at(y, 23, 30), end: at(TODAY, 0, 30) }, // 60 late minutes, 30 of them today
      { start: at(TODAY, 9), end: at(TODAY, 9, 45) },
    ];
    const use = phoneUseByDay(spans, [at(TODAY, 9), at(TODAY, 12), at(y, 10)], [TODAY]).get(TODAY)!;
    expect(use).toEqual({ screen: 75, unlocks: 2, late: 60 });
  });

  it('counts deep and REM sleep', () => {
    const y = addDays(TODAY, -1);
    const stages = [
      { start: at(y, 23), end: at(TODAY, 0, 30), kind: 'deep' as const },
      { start: at(TODAY, 4), end: at(TODAY, 5), kind: 'rem' as const },
      { start: at(TODAY, 5), end: at(TODAY, 6), kind: 'other' as const },
    ];
    expect(stageMinutes(stages, at(y, 18), at(TODAY, 14))).toEqual({ deep: 90, rem: 60 });
  });
});
