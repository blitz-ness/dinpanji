import { describe, expect, it } from 'vitest';

import { MAX_APP_LIMITS, minutesUsed, normaliseAppLimits } from './appLimits';

const MIN = 60_000;

describe('limits for single apps', () => {
  it('keeps good rules, one for each app, and no more than fit', () => {
    expect(
      normaliseAppLimits([
        { id: 'a.b', label: ' Chat ', minutes: 30 },
        { id: 'a.b', label: 'Again', minutes: 5 },
        { id: 'c', label: ' ', minutes: 9999 },
        { id: 'd', label: 'D', minutes: 0 },
        { id: '', label: 'x', minutes: 5 },
        { id: 'e', label: 'E', minutes: '5' },
        null,
      ]),
    ).toEqual([
      { id: 'a.b', label: 'Chat', minutes: 30 },
      { id: 'c', label: 'c', minutes: 480 },
      { id: 'd', label: 'D', minutes: 1 },
    ]);
    expect(normaliseAppLimits('x')).toEqual([]);
    expect(normaliseAppLimits(Array.from({ length: 20 }, (_, i) => ({ id: `a${i}`, label: 'x', minutes: 5 })))).toHaveLength(
      MAX_APP_LIMITS,
    );
  });

  it('adds up the time since midnight only', () => {
    const spans = [
      { app: 'a', start: -10 * MIN, end: 5 * MIN },
      { app: 'a', start: 10 * MIN, end: 12.5 * MIN },
      { app: 'b', start: -10 * MIN, end: -5 * MIN },
    ];
    expect(minutesUsed(spans, 0)).toEqual(
      new Map([
        ['a', 7],
        ['b', 0],
      ]),
    );
  });
});
