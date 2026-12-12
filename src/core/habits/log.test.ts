import { describe, expect, it } from 'vitest';

import { TODAY, checkIn, habit } from '../test/fixtures';
import { activeDays, buildLogs, completionOn, logFor } from './log';

describe('check-in log', () => {
  it('adds up devices for the same day', () => {
    const logs = buildLogs(
      [checkIn(TODAY, 3, { device: 'a', at: 10 }), checkIn(TODAY, 2, { device: 'b', at: 20 })],
      [],
    );
    expect(logFor(logs, 'h1').totals.get(TODAY)).toEqual({ amount: 5, tiny: false, at: 20 });
  });

  it('ignores empty rows', () => {
    const logs = buildLogs([checkIn(TODAY, 0)], []);
    expect(logFor(logs, 'h1').totals.size).toBe(0);
  });

  it('measures completion against the target', () => {
    const h = habit({ kind: 'count', target: 8 });
    const log = logFor(buildLogs([checkIn(TODAY, 6)], []), 'h1');
    expect(completionOn(h, log, TODAY)).toBe(0.75);
    const tinyLog = logFor(buildLogs([checkIn(TODAY, 0, { tiny: true })], []), 'h1');
    expect(completionOn(h, tinyLog, TODAY)).toBe(1);
  });

  it('counts active days across habits once', () => {
    expect(
      activeDays([
        checkIn('2026-12-10'),
        checkIn('2026-12-10', 1, { habitId: 'h2' }),
        checkIn('2026-12-11', 0),
        checkIn('2026-12-12', 0, { tiny: true }),
      ]),
    ).toBe(2);
  });
});
