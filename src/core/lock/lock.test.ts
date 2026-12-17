import { describe, expect, it } from 'vitest';

import { GRACE_MS, isPin, NO_TRIES, parseTries, shouldLock, waitLeft } from './lock';

describe('app lock', () => {
  it('takes six plain digits as a PIN', () => {
    expect(isPin('012345')).toBe(true);
    for (const bad of ['', '12345', '1234567', '12345a', '১২৩৪৫৬', '12345\n']) expect(isPin(bad)).toBe(false);
  });

  it('lets a few slips through, then makes each wrong PIN wait longer', () => {
    const wait = (fails: number) => waitLeft({ fails, last: 1000 }, 1000) / 1000;
    expect([0, 1, 4, 5, 6, 7, 8, 50].map(wait)).toEqual([0, 0, 0, 30, 60, 300, 900, 900]);
  });

  it('counts the wait down, and never past the full wait when the clock is set back', () => {
    const tries = { fails: 5, last: 100_000 };
    expect(waitLeft(tries, 110_000)).toBe(20_000);
    expect(waitLeft(tries, 130_000)).toBe(0);
    expect(waitLeft(tries, 0)).toBe(30_000);
  });

  it('asks again after a minute away, not for a quick switch', () => {
    const at = (wall: number, steady = wall) => ({ wall, steady });
    expect(shouldLock(null, at(5))).toBe(false);
    expect(shouldLock(at(1000), at(1000 + GRACE_MS - 1))).toBe(false);
    expect(shouldLock(at(1000), at(1000 + GRACE_MS))).toBe(true);
    expect(shouldLock(at(1000), at(999))).toBe(true);
    // The phone's clock set back to just after the app was left.
    expect(shouldLock(at(1000), at(2000, 1000 + GRACE_MS))).toBe(true);
  });

  it('reads saved tries and ignores damaged ones', () => {
    expect(parseTries('{"fails":3,"last":7}')).toEqual({ fails: 3, last: 7 });
    for (const bad of [null, '', 'x', 'null', '{"fails":"3","last":7}', '{"fails":2}']) expect(parseTries(bad)).toEqual(NO_TRIES);
  });
});
