import { describe, expect, it } from 'vitest';

import { PET_STAGES } from '../pet';
import { CLIP_MS, CUES, momentAt, STILLS, track } from './clip';

describe('the clip', () => {
  it('is short, and its cues come in order', () => {
    expect(CLIP_MS).toBeLessThanOrEqual(20_000);
    const at = CUES.map((c) => c.at);
    expect(at).toEqual([...new Set(at)].sort((a, b) => a - b));
    expect(at.at(-1)).toBeLessThan(CLIP_MS);
  });

  it('starts with a sleeping seed and no words, and ends with the question', () => {
    expect(momentAt(0)).toMatchObject({ beat: null, stage: 'seed', asleep: true, done: 0, act: null });
    expect(momentAt(CLIP_MS)).toMatchObject({ beat: 'ready', stage: 'adult', asleep: false, done: 3 });
  });

  it('keeps what a cue does not name, but plays an act only at its own cue', () => {
    expect(momentAt(5400)).toMatchObject({ beat: 'habit', stage: 'sprout', done: 1, act: null });
    expect(momentAt(5100).act).toBe('cheer');
  });

  it('never lets the pet shrink', () => {
    const order = PET_STAGES.map((s) => s.id);
    const sizes = CUES.map((c) => order.indexOf(momentAt(c.at).stage));
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it('has one still picture for every line', () => {
    expect(STILLS.map((ms) => momentAt(ms).beat)).toEqual(['hello', 'habit', 'grow', 'areas', 'yours', 'ready']);
  });

  it('leaves every line up long enough to read', () => {
    const starts = CUES.filter((c) => c.beat).map((c) => c.at);
    starts.slice(1).forEach((at, i) => expect(at - starts[i]!).toBeGreaterThanOrEqual(1800));
  });
});

describe('a track', () => {
  const at = (t: ReturnType<typeof track>, ms: number) => t.outputRange[t.inputRange.indexOf(ms)];

  it('holds between moves and ends on the last value', () => {
    const t = track(1, [
      [1000, 2000, 5],
      [2000, 3000, 2, 'pop'],
    ]);
    expect(at(t, 0)).toBe(1);
    expect(at(t, 1000)).toBe(1);
    expect(at(t, 2000)).toBe(5);
    expect(at(t, 3000)).toBeCloseTo(2);
    expect(at(t, CLIP_MS)).toBe(2);
  });

  it('only goes forward in time, also when a move starts at zero or ends with the clip', () => {
    const t = track(0, [
      [0, 500, 1],
      [CLIP_MS - 500, CLIP_MS, 3],
    ]);
    t.inputRange.slice(1).forEach((ms, i) => expect(ms).toBeGreaterThan(t.inputRange[i]!));
    expect(t.outputRange.at(-1)).toBe(3);
  });
});
