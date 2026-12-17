import { describe, expect, it } from 'vitest';

import { isSit, SIT_KEYS, sitAt, SITS } from './sits';

const MIN = 60_000;

describe('sitting still', () => {
  it('walks through every line in order, whatever the length', () => {
    for (const minutes of SITS.meditate.minutes) {
      const seen: string[] = [];
      for (let at = 0; at < minutes * MIN; at += 1000) {
        const { line } = sitAt('meditate', minutes, at);
        if (line !== seen.at(-1)) seen.push(line);
      }
      expect(seen).toEqual(SITS.meditate.lines.map(([key]) => key));
    }
  });

  it('says nothing while you do nothing', () => {
    expect(sitAt('nothing', 5, 2 * MIN)).toEqual({ line: '', progress: 0.4, finished: false });
  });

  it('is over at the end, also when the phone slept through it', () => {
    expect(sitAt('unwind', 3, 3 * MIN - 1).finished).toBe(false);
    expect(sitAt('unwind', 3, 90 * MIN)).toEqual({ line: 'around', progress: 1, finished: true });
    expect(sitAt('unwind', 3, -5)).toEqual({ line: 'shake', progress: 0, finished: false });
  });

  it('knows its own names only', () => {
    expect(SIT_KEYS.every(isSit)).toBe(true);
    expect(isSit('toString')).toBe(false);
  });
});
