import { describe, expect, it } from 'vitest';

import { addDays, dayRange } from '../dates';
import { TODAY, checkIn, everyDay, habit, rest } from '../test/fixtures';
import { buildLogs, logFor } from './log';
import { strength, strengthSeries } from './strength';
import type { CheckIn } from './types';

function score(h: ReturnType<typeof habit>, checkIns: CheckIn[], rests = [] as ReturnType<typeof rest>[]) {
  return strength(h, logFor(buildLogs(checkIns, rests), h.id), TODAY);
}

describe('habit strength', () => {
  it('starts at zero', () => {
    expect(score(habit(), [])).toBe(0);
  });

  it('reaches half in 13 days and above 95% by day 66', () => {
    const h13 = habit({ startDay: addDays(TODAY, -12) });
    expect(score(h13, everyDay(h13.startDay, TODAY))).toBeCloseTo(0.5, 5);

    const h66 = habit({ startDay: addDays(TODAY, -65) });
    expect(score(h66, everyDay(h66.startDay, TODAY))).toBeGreaterThan(0.95);
  });

  it('drops only a little after one miss, and never resets', () => {
    const h = habit({ startDay: addDays(TODAY, -60) });
    const all = everyDay(h.startDay, addDays(TODAY, -1));
    const before = score(h, all);
    const oneMiss = all.filter((c) => c.day !== addDays(TODAY, -1));
    const after = score(h, oneMiss);
    expect(after).toBeLessThan(before);
    expect(before - after).toBeLessThan(0.06);
    expect(after).toBeGreaterThan(0.85);
  });

  it('does not count an unfinished today', () => {
    const h = habit({ startDay: addDays(TODAY, -20) });
    const untilYesterday = everyDay(h.startDay, addDays(TODAY, -1));
    const series = strengthSeries(h, logFor(buildLogs(untilYesterday, []), h.id), TODAY);
    expect(series.at(-1)!.score).toBe(series.at(-2)!.score);
  });

  it('holds still on rest days', () => {
    const h = habit({ startDay: addDays(TODAY, -20) });
    const days = everyDay(h.startDay, addDays(TODAY, -4));
    const rests = dayRange(addDays(TODAY, -3), addDays(TODAY, -1)).map((d) => rest(d));
    const withRest = score(h, days, rests);
    const ended = score(habit({ startDay: h.startDay }), days.slice(0), []);
    expect(withRest).toBeGreaterThan(ended);
    const series = strengthSeries(h, logFor(buildLogs(days, rests), h.id), TODAY);
    expect(series.at(-1)!.score).toBe(series.at(-4)!.score);
  });

  it('skips days a weekday schedule does not plan', () => {
    // Mon, Wed, Fri only; done on each of them.
    const h = habit({ startDay: addDays(TODAY, -27), schedule: { type: 'weekdays', days: [1, 3, 5] } });
    const done = dayRange(h.startDay, TODAY)
      .filter((d) => [1, 3, 5].includes(new Date(`${d}T00:00:00Z`).getUTCDay()))
      .map((d) => checkIn(d));
    expect(done).toHaveLength(12);
    // 12 counted days, all done: 1 - 0.5^(12/13)
    expect(score(h, done)).toBeCloseTo(1 - Math.pow(0.5, 12 / 13), 5);
  });

  it('rewards three times a week as fully as daily', () => {
    const h = habit({ startDay: addDays(TODAY, -90), schedule: { type: 'perWeek', times: 3 } });
    const done = dayRange(h.startDay, TODAY)
      .filter((_, i) => i % 7 === 0 || i % 7 === 2 || i % 7 === 4)
      .map((d) => checkIn(d));
    expect(score(h, done)).toBeGreaterThan(0.9);
  });

  it('gives partial credit for counted habits and full credit for the tiny version', () => {
    const h = habit({ kind: 'count', target: 8, startDay: addDays(TODAY, -12) });
    const half = everyDay(h.startDay, TODAY, 4);
    // Today is only half done, so 12 days count, each at 50%.
    expect(score(h, half)).toBeCloseTo(0.5 * (1 - Math.pow(0.5, 12 / 13)), 5);
    const tiny = everyDay(h.startDay, TODAY, 0).map((c) => ({ ...c, tiny: true }));
    expect(score(h, tiny)).toBeCloseTo(0.5, 5);
  });

  it('always stays between 0 and 1 for random histories', () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let run = 0; run < 50; run++) {
      const h = habit({
        kind: 'count',
        target: 1 + Math.floor(random() * 10),
        startDay: addDays(TODAY, -Math.floor(random() * 400)),
        schedule: random() < 0.5 ? { type: 'daily' } : { type: 'perWeek', times: 1 + Math.floor(random() * 7) },
      });
      const checkIns = dayRange(h.startDay, TODAY)
        .filter(() => random() < 0.6)
        .map((d) => checkIn(d, Math.floor(random() * 15), { device: random() < 0.5 ? 'a' : 'b' }));
      for (const p of strengthSeries(h, logFor(buildLogs(checkIns, []), h.id), TODAY)) {
        expect(p.score).toBeGreaterThanOrEqual(0);
        expect(p.score).toBeLessThanOrEqual(1);
      }
    }
  });
});
