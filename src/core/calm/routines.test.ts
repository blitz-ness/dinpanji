import { describe, expect, it } from 'vitest';

import { holdsOf, POSES, ROUTINE_KEYS, routineAt, routineKind, routineMinutes, routineSeconds, startOfHold } from './routines';

describe('routines', () => {
  it('each but the intervals fits in under eight minutes and uses known poses', () => {
    for (const r of ROUTINE_KEYS) {
      expect(routineSeconds(r)).toBeLessThanOrEqual(r === 'intervals' ? 35 * 60 : 8 * 60);
      for (const h of holdsOf(r)) expect(POSES).toContain(h.pose);
    }
  });

  it('counts the ones that raise the heart rate as endurance', () => {
    expect(ROUTINE_KEYS.filter((r) => routineKind(r) === 'endurance')).toEqual(['burst', 'intervals']);
  });

  it('spells out both sides, left first', () => {
    const holds = holdsOf('desk');
    expect(holds.slice(0, 2)).toEqual([
      { pose: 'neckStretch', side: 'left', seconds: 30 },
      { pose: 'neckStretch', side: 'right', seconds: 30 },
    ]);
    expect(routineSeconds('desk')).toBe(270);
    expect(routineMinutes('desk')).toBe(5);
  });

  it('follows the clock through the holds', () => {
    expect(routineAt('desk', 0)).toMatchObject({ index: 0, secondsLeft: 30, progress: 0, finished: false });
    expect(routineAt('desk', 31_000)).toMatchObject({ index: 1, secondsLeft: 29 });
    expect(routineAt('desk', 31_000).next).toEqual({ pose: 'shoulderRolls', side: null, seconds: 40 });
    expect(routineAt('desk', 270_000)).toMatchObject({ finished: true, hold: null });
  });

  it('can skip to the start of any hold', () => {
    expect(startOfHold('desk', 2)).toBe(60_000);
    expect(routineAt('desk', startOfHold('desk', 2)).index).toBe(2);
  });
});
