import { describe, expect, it } from 'vitest';

import { checkInAct, faceFor, idleAct, isAsleep, PET_ACTS } from './acts';
import { PET_MOODS } from './mood';

describe('idleAct', () => {
  it('picks an act for every awake mood across the whole range of rolls', () => {
    for (const mood of PET_MOODS) {
      for (const roll of [0, 0.5, 0.999999, 1]) {
        const act = idleAct(mood, roll);
        if (isAsleep(mood)) expect(act).toBeNull();
        else expect(PET_ACTS).toContain(act);
      }
    }
  });

  it('leaves you alone while you focus', () => {
    expect(idleAct('focusing', 0.5)).toBeNull();
  });
});

describe('faceFor', () => {
  it('shows the mood when nothing is playing', () => {
    expect(faceFor('sleeping', null)).toBe('asleep');
    expect(faceFor('waiting', null)).toBe('calm');
    expect(faceFor('happy', null)).toBe('glad');
    expect(faceFor('resting', null)).toBe('calm');
  });

  it('wakes up for a check-in, even at night', () => {
    expect(faceFor('sleeping', checkInAct(false))).toBe('joy');
    expect(faceFor('sleeping', checkInAct(true))).toBe('joy');
  });
});
