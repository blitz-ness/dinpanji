import { describe, expect, it } from 'vitest';

import { momentFor, type DaySnapshot } from './moment';

const at = (done: number, due: number, stage: DaySnapshot['stage'] = 'sprout'): DaySnapshot => ({ done, due, stage });

describe('momentFor', () => {
  it('marks the habit that finishes the day, and no other', () => {
    expect(momentFor(at(1, 3), at(2, 3))).toBeNull();
    expect(momentFor(at(2, 3), at(3, 3))).toBe('dayDone');
    expect(momentFor(at(3, 3), at(4, 4))).toBeNull();
  });

  it('stays quiet when the day ends without doing anything', () => {
    expect(momentFor(at(2, 3), at(2, 2))).toBeNull();
    expect(momentFor(at(0, 1), at(0, 0))).toBeNull();
    expect(momentFor(at(3, 3), at(2, 3))).toBeNull();
  });

  it('puts growing first, and never marks a step back', () => {
    expect(momentFor(at(0, 1, 'seed'), at(1, 1, 'hatchling'))).toBe('grew');
    expect(momentFor(at(1, 3, 'sprout'), at(1, 3, 'young'))).toBe('grew');
    expect(momentFor(at(1, 3, 'hatchling'), at(0, 3, 'seed'))).toBeNull();
  });
});
