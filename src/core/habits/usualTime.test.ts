import { describe, expect, it } from 'vitest';

import { addDays, dateOf } from '../dates';
import { checkIn, TODAY } from '../test/fixtures';
import { suggestedReminder, usualTime } from './usualTime';

function at(day: string, h: number, m: number): number {
  const d = dateOf(day);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

describe('usual time', () => {
  it('is the median first check-in of each day', () => {
    const mins = [40, 45, 50, 55, 59, 30];
    const checkIns = mins.map((m, i) => checkIn(addDays(TODAY, -i - 1), 1, { at: at(addDays(TODAY, -i - 1), 7, m) }));
    checkIns.push(checkIn(addDays(TODAY, -1), 1, { at: at(addDays(TODAY, -1), 21, 0), device: 'b' }));
    expect(usualTime(checkIns, 'h1', TODAY)).toBe('07:48');
    expect(usualTime(checkIns.slice(0, 4), 'h1', TODAY)).toBeNull();
    expect(usualTime(checkIns, 'h2', TODAY)).toBeNull();
  });

  it('suggests a reminder a little before, unless the current one is close', () => {
    expect(suggestedReminder('07:48', ['06:00'])).toBe('07:35');
    expect(suggestedReminder('07:48', ['07:20'])).toBeNull();
    expect(suggestedReminder('00:05', ['23:50'])).toBeNull();
    expect(suggestedReminder('07:48', [])).toBe('07:35');
    expect(suggestedReminder(null, ['06:00'])).toBeNull();
  });
});
