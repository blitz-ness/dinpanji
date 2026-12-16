import { describe, expect, it } from 'vitest';

import type { Note } from '../notes/notes';
import { cravingCurve, dayOfReset, easing, lastDay, normaliseReset, parseStimuli, resetOn, type Reset } from './reset';

const reset = (over: Partial<Reset> = {}): Reset => ({
  id: 'r',
  from: '2026-12-01',
  days: 7,
  stimuli: ['social'],
  barrier: '',
  stopped: '',
  ...over,
});
const craving = (day: string, level: number): Note => ({
  id: `craving-${day}`,
  kind: 'craving',
  day,
  text: '',
  tag: String(level),
  done: false,
});

describe('a dopamine reset', () => {
  it('reads rows and keeps the stimuli in order', () => {
    expect(parseStimuli('sweets,social,nope,social')).toEqual(['social', 'sweets']);
    expect(normaliseReset('r', { from: '2026-12-01', days: 30, stimuli: 'video', barrier: ' App  off ', stopped: '' })).toEqual({
      id: 'r',
      from: '2026-12-01',
      days: 30,
      stimuli: ['video'],
      barrier: 'App off',
      stopped: '',
    });
    expect(normaliseReset('r', { from: '2026-12-01', days: 3, stimuli: 'video' })).toBeNull();
    expect(normaliseReset('r', { from: '2026-12-01', days: 7, stimuli: '' })).toBeNull();
  });

  it('knows which day it is and when it ends', () => {
    expect(lastDay(reset())).toBe('2026-12-07');
    expect(lastDay(reset({ stopped: '2026-12-03' }))).toBe('2026-12-03');
    expect(resetOn([reset()], '2026-12-07')?.id).toBe('r');
    expect(resetOn([reset()], '2026-12-08')).toBeNull();
    expect(dayOfReset(reset(), '2026-12-03')).toBe(3);
  });

  it('draws the pull day by day and notices when it eases', () => {
    const levels = [5, 5, 4, 3, 2, 2, 1];
    const notes = levels.map((l, i) => craving(`2026-12-0${i + 1}`, l));
    expect(cravingCurve(reset(), notes.slice(0, 3), '2026-12-04')).toEqual([5, 5, 4, 0]);
    expect(easing(cravingCurve(reset(), notes, '2026-12-10'))).toBe(true);
    expect(easing([5, 5, 5, 5, 5, 5])).toBe(false);
    expect(easing([5, 4, 3])).toBe(false);
  });
});
