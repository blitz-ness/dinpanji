/**
 * DESIGN.md's budget: five years of daily data for 20 habits opens and charts
 * without lag. This seeds that much data and times the work a phone does when
 * the app opens and when the stats and pet screens draw. The limits are loose
 * on purpose, so a slow CI machine does not fail the test; they catch work
 * that grows much faster than the data, not small slowdowns.
 */
import { describe, expect, it } from 'vitest';

import { addDays, type DayKey } from './dates';
import { exportCsv } from './export/export';
import { buildLogs, logFor } from './habits/log';
import { dailySummary, heatmap, totalDoneDays } from './habits/stats';
import { strengthSeries } from './habits/strength';
import { buildToday } from './habits/today';
import type { CheckIn, RestDay } from './habits/types';
import { activeDayKeys, petState } from './pet/pet';
import { TODAY, habit } from './test/fixtures';

const HABITS = 20;
const DAYS = 5 * 365;
const FIRST: DayKey = addDays(TODAY, -(DAYS - 1));

function seed() {
  const habits = Array.from({ length: HABITS }, (_, i) =>
    habit({
      id: `h${i}`,
      name: `Habit ${i}`,
      kind: i % 3 === 0 ? 'count' : 'check',
      target: i % 3 === 0 ? 8 : 1,
      startDay: FIRST,
      timeOfDay: (['morning', 'afternoon', 'evening', 'anytime'] as const)[i % 4],
    }),
  );
  const checkIns: CheckIn[] = [];
  const rests: RestDay[] = [];
  for (let d = 0; d < DAYS; d++) {
    const day = addDays(FIRST, d);
    for (let i = 0; i < HABITS; i++) {
      // A steady but imperfect pattern: most days done, some missed, a few rest days, two devices.
      const n = (d * 7 + i * 13) % 10;
      if (n === 0) rests.push({ habitId: `h${i}`, day });
      else if (n > 2) checkIns.push({ habitId: `h${i}`, day, device: n % 2 ? 'a' : 'b', amount: i % 3 === 0 ? 8 : 1, tiny: false, at: d });
    }
  }
  return { habits, checkIns, rests };
}

function timed<T>(work: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = work();
  return { value, ms: performance.now() - start };
}

describe('five years of data for 20 habits', () => {
  const { habits, checkIns, rests } = seed();

  it('opens: logs, the Today screen and the pet', () => {
    expect(checkIns.length).toBeGreaterThan(20_000);
    const { value: logs, ms } = timed(() => {
      const built = buildLogs(checkIns, rests);
      buildToday(habits, built, TODAY, 1, false);
      petState(habits, built, activeDayKeys(checkIns), TODAY, 9);
      return built;
    });
    expect(logs.size).toBe(HABITS);
    expect(ms).toBeLessThan(1500);
  });

  it('charts: heatmaps, strength, totals and the daily summary for every habit', () => {
    const logs = buildLogs(checkIns, rests);
    const { ms } = timed(() => {
      for (const h of habits) {
        const log = logFor(logs, h.id);
        heatmap(h, log, TODAY, 53, 1);
        strengthSeries(h, log, TODAY);
        totalDoneDays(h, log);
      }
      dailySummary(habits, logs, TODAY, 365);
    });
    expect(ms).toBeLessThan(3000);
  });

  it('exports every day to CSV', () => {
    const { value: csv, ms } = timed(() =>
      exportCsv({
        habits,
        checkIns,
        rests,
        reviews: [],
        focusSessions: [],
        urges: [],
        dailies: [],
        dayLogs: [],
        lifeAreas: [],
        aims: [],
        habitAreas: [],
        planItems: [],
        moves: [],
        bodyRests: [],
        attention: [],
        distractions: [],
        reflections: [],
        undone: [],
        birthYear: 0,
        vo2Goal: 0,
        moneyMonths: [],
        books: [],
        highlights: [],
        readDays: [],
        pauses: [],
        people: [],
        contacts: [],
        notes: [],
        resets: [],
        settings: { habitLimit: 20, petName: '', petColor: 'moss', petHidden: false },
      }),
    );
    expect(csv.split('\r\n').length).toBe(checkIns.length + rests.length + 2);
    expect(ms).toBeLessThan(3000);
  });
});
