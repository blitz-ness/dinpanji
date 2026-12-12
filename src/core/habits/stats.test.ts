import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY, checkIn, everyDay, habit, rest } from '../test/fixtures';
import { buildLogs, logFor } from './log';
import { bestDayPart, checkInTimes, completionRate, dailySummary, dayPartOf, heatmap, totalDoneDays } from './stats';

describe('stats', () => {
  it('measures completion over planned days, skipping rest and an unfinished today', () => {
    const h = habit({ startDay: addDays(TODAY, -9) });
    const log = logFor(
      buildLogs(everyDay(addDays(TODAY, -9), addDays(TODAY, -5)), [rest(addDays(TODAY, -4))]),
      'h1',
    );
    // 10 days: 5 done, 1 rest, today unfinished -> 5 of 8
    expect(completionRate(h, log, addDays(TODAY, -9), TODAY, TODAY)).toBeCloseTo(5 / 8);
  });

  it('measures flexible habits against the expected count', () => {
    const h = habit({ startDay: addDays(TODAY, -13), schedule: { type: 'perWeek', times: 2 } });
    const log = logFor(buildLogs([checkIn(addDays(TODAY, -13)), checkIn(addDays(TODAY, -10)), checkIn(addDays(TODAY, -3))], []), 'h1');
    // 13 judged days (today unfinished): expected 2 * 13 / 7 ≈ 3.71, done 3
    expect(completionRate(h, log, h.startDay, TODAY, TODAY)).toBeCloseTo(3 / ((2 * 13) / 7));
  });

  it('returns null when nothing was planned', () => {
    const h = habit({ startDay: TODAY });
    expect(completionRate(h, logFor(new Map(), 'h1'), addDays(TODAY, -5), addDays(TODAY, -1), TODAY)).toBeNull();
  });

  it('builds a heatmap of whole weeks', () => {
    const h = habit({ startDay: addDays(TODAY, -3) });
    const weeks = heatmap(h, logFor(buildLogs([checkIn(TODAY)], []), 'h1'), TODAY, 3, 1);
    expect(weeks).toHaveLength(3);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    const cells = weeks.flat();
    expect(cells.find((c) => c.day === TODAY)!.value).toBe(1);
    expect(cells.find((c) => c.day === addDays(TODAY, 1))!.value).toBeNull();
    expect(cells.find((c) => c.day === addDays(TODAY, -5))!.value).toBeNull();
  });

  it('finds the best part of the day', () => {
    expect(dayPartOf(6)).toBe('morning');
    expect(dayPartOf(13)).toBe('afternoon');
    expect(dayPartOf(20)).toBe('evening');
    expect(dayPartOf(2)).toBe('night');
    const at = (h: number) => new Date(2026, 11, 12, h).getTime();
    const counts = checkInTimes([checkIn(TODAY, 1, { at: at(7) }), checkIn(TODAY, 1, { at: at(8) }), checkIn(TODAY, 1, { at: at(21) })], 'h1');
    expect(bestDayPart(counts)).toBe('morning');
    expect(bestDayPart({ morning: 0, afternoon: 0, evening: 0, night: 0 })).toBeNull();
  });

  it('counts done days and summarises each day', () => {
    const a = habit({ id: 'h1', startDay: addDays(TODAY, -2) });
    const b = habit({ id: 'h2', startDay: addDays(TODAY, -2), schedule: { type: 'perWeek', times: 2 } });
    const logs = buildLogs([checkIn(TODAY), checkIn(TODAY, 1, { habitId: 'h2' }), checkIn(addDays(TODAY, -1))], []);
    expect(totalDoneDays(a, logFor(logs, 'h1'))).toBe(2);
    expect(dailySummary([a, b], logs, TODAY, 3)).toEqual([
      { day: addDays(TODAY, -2), done: 0, planned: 1 },
      { day: addDays(TODAY, -1), done: 1, planned: 1 },
      { day: TODAY, done: 2, planned: 2 },
    ]);
  });
});
