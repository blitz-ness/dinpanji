import { describe, expect, it } from 'vitest';

import { daysLeftInSeason, lookBackDue, previousSeason, seasonOf } from './seasons';

describe('the six seasons', () => {
  it('knows the season of a day, across the turn of the year', () => {
    expect(seasonOf('2026-12-13')).toEqual({ season: 'hemonto', key: '2026-hemonto', from: '2026-10-17', to: '2026-12-15' });
    expect(seasonOf('2026-12-16').season).toBe('sheet');
    expect(seasonOf('2027-01-20')).toEqual({ season: 'sheet', key: '2026-sheet', from: '2026-12-16', to: '2027-02-13' });
    expect(seasonOf('2026-04-14').season).toBe('grishmo');
    expect(seasonOf('2026-04-13').season).toBe('boshonto');
    expect(seasonOf('2028-02-29').season).toBe('boshonto');
    expect(seasonOf('2026-06-15').season).toBe('borsha');
    expect(seasonOf('2026-08-16').season).toBe('shorot');
  });

  it('offers a look back in the first days of a new season', () => {
    expect(lookBackDue('2026-12-13')).toBeNull();
    expect(lookBackDue('2026-12-16')?.key).toBe('2026-hemonto');
    expect(lookBackDue('2026-12-25')?.key).toBe('2026-hemonto');
    expect(lookBackDue('2026-12-26')).toBeNull();
    expect(previousSeason('2026-04-20').key).toBe('2026-boshonto');
    expect(daysLeftInSeason('2026-12-13')).toBe(3);
  });
});
