import { describe, expect, it } from 'vitest';

import { PET_STAGES, stageForActiveDays } from './stage';

describe('stageForActiveDays', () => {
  it('starts as a seed', () => {
    expect(stageForActiveDays(0)).toEqual({
      stage: 'seed',
      next: 'hatchling',
      daysToNext: 1,
      progress: 0,
    });
  });

  it('hatches on the first active day', () => {
    expect(stageForActiveDays(1)).toMatchObject({ stage: 'hatchling', next: 'sprout', daysToNext: 20, progress: 0 });
  });

  it('changes stage exactly at each threshold', () => {
    for (const stage of PET_STAGES) {
      expect(stageForActiveDays(stage.minActiveDays).stage).toBe(stage.id);
    }
  });

  it('reaches adulthood stages at 66, 180 and 365 days', () => {
    expect(stageForActiveDays(65).stage).toBe('sprout');
    expect(stageForActiveDays(66).stage).toBe('young');
    expect(stageForActiveDays(180).stage).toBe('adult');
    expect(stageForActiveDays(365).stage).toBe('sage');
  });

  it('stays a sage forever', () => {
    expect(stageForActiveDays(5000)).toEqual({
      stage: 'sage',
      next: null,
      daysToNext: 0,
      progress: 1,
    });
  });

  it('never goes backwards as days grow', () => {
    let last = -1;
    for (let day = 0; day <= 400; day++) {
      const index = PET_STAGES.findIndex((s) => s.id === stageForActiveDays(day).stage);
      expect(index).toBeGreaterThanOrEqual(last);
      last = index;
    }
  });

  it('keeps progress between 0 and 1', () => {
    for (let day = 0; day <= 400; day++) {
      const { progress } = stageForActiveDays(day);
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(1);
    }
  });

  it('rejects negative or invalid input', () => {
    expect(() => stageForActiveDays(-1)).toThrow(RangeError);
    expect(() => stageForActiveDays(Number.NaN)).toThrow(RangeError);
  });
});
