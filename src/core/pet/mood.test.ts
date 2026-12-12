import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY } from '../test/fixtures';
import { isNight, petMood } from './mood';

const ago = (n: number) => addDays(TODAY, -n);

describe('petMood', () => {
  it('waits when nothing was ever checked in', () => {
    expect(petMood([], TODAY, 12)).toBe('waiting');
  });

  it('is happy once you check in today', () => {
    expect(petMood([ago(1), TODAY], TODAY, 12)).toBe('happy');
    expect(petMood([TODAY], TODAY, 23)).toBe('happy');
  });

  it('waits after one or two quiet days, never warns', () => {
    expect(petMood([ago(1)], TODAY, 12)).toBe('waiting');
    expect(petMood([ago(3)], TODAY, 12)).toBe('waiting');
  });

  it('naps after three quiet days and throws a party on return', () => {
    expect(petMood([ago(4)], TODAY, 12)).toBe('napping');
    expect(petMood([ago(4), TODAY], TODAY, 12)).toBe('welcomeBack');
    expect(petMood([ago(3), TODAY], TODAY, 12)).toBe('happy');
  });

  it('sleeps at night while waiting', () => {
    expect(petMood([ago(1)], TODAY, 22)).toBe('sleeping');
    expect(petMood([ago(1)], TODAY, 4)).toBe('sleeping');
    expect(petMood([ago(1)], TODAY, 5)).toBe('waiting');
  });

  it('ignores days after today and does not care about order', () => {
    expect(petMood([addDays(TODAY, 2), ago(1)], TODAY, 12)).toBe('waiting');
    expect(petMood([TODAY, ago(10)], TODAY, 12)).toBe('welcomeBack');
  });

  it('knows the night hours', () => {
    expect([21, 22, 0, 4, 5].map(isNight)).toEqual([false, true, true, true, false]);
  });
});
