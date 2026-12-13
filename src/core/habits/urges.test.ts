import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { normaliseUrge, quitStats, urgeId, type Urge } from './urges';

const START = '2026-12-01';
const TODAY = '2026-12-13';

function urge(day: string, slipped: boolean, extra: Partial<Urge> = {}): Urge {
  const at = new Date(`${day}T20:30:00`).getTime();
  return { id: urgeId('a', at), habitId: 'h', day, at, device: 'a', slipped, trigger: '', ...extra };
}

describe('break-a-habit numbers', () => {
  it('counts days since the start when there has been no slip', () => {
    const s = quitStats([urge('2026-12-05', false)], START, TODAY);
    expect(s).toMatchObject({ daysClean: 12, longestRun: 12, slipsTotal: 0, passedThisWeek: 0, slippedToday: false });
  });

  it('counts from the last slip, and keeps the longest run between slips', () => {
    const urges = [
      urge('2026-12-09', true),
      urge('2026-12-02', true),
      urge('2026-12-12', false, { trigger: 'boredom' }),
      urge('2026-12-11', false, { trigger: 'boredom' }),
      urge('2026-12-10', false, { trigger: 'stress' }),
    ];
    const s = quitStats(urges, START, TODAY);
    expect(s.daysClean).toBe(4);
    // 3rd to 8th of December: six days without a slip.
    expect(s.longestRun).toBe(6);
    expect(s.slipsTotal).toBe(2);
    expect(s.passedThisWeek).toBe(3);
    expect(s.slipsThisWeek).toBe(1);
    expect(s.topTrigger).toBe('boredom');
    expect(s.peakPart).toBe('evening');
  });

  it('shows a slip today as zero days, without losing the best run', () => {
    const s = quitStats([urge(TODAY, true)], START, TODAY);
    expect(s).toMatchObject({ daysClean: 0, longestRun: 12, slippedToday: true });
  });

  it('ignores urges in the future or before the start', () => {
    const s = quitStats([urge('2026-12-20', true), urge('2026-11-20', true)], START, TODAY);
    expect(s).toMatchObject({ daysClean: 12, slipsTotal: 0 });
  });

  it('never gives a run longer than the days since the start', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 40 }), fc.boolean())), (items) => {
        const urges = items.map(([offset, slipped]) => urge(addDays(START, offset), slipped));
        const s = quitStats(urges, START, TODAY);
        expect(s.daysClean).toBeGreaterThanOrEqual(0);
        expect(s.daysClean).toBeLessThanOrEqual(s.longestRun);
        expect(s.longestRun).toBeLessThanOrEqual(12);
      }),
    );
  });

  it('reads only valid urges from synced data', () => {
    expect(normaliseUrge('a|1', { habitId: 'h', day: TODAY, at: 1, device: 'a', slipped: true, trigger: 'tired' })).toMatchObject({
      slipped: true,
      trigger: 'tired',
    });
    expect(normaliseUrge('a|1', { habitId: 'h', day: TODAY, at: 1, device: 'a', trigger: 'nonsense' })).toMatchObject({
      slipped: false,
      trigger: '',
    });
    expect(normaliseUrge('a|1', { habitId: '', day: TODAY, at: 1, device: 'a' })).toBeNull();
    expect(normaliseUrge('a|1', { habitId: 'h', day: 'x', at: 1, device: 'a' })).toBeNull();
  });
});
