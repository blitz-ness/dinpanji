import { describe, expect, it } from 'vitest';

import { restingMood } from '../pet/mood';
import { MAX_SUGGESTIONS, petRests, suggestionsFor } from './suggest';

describe('suggestionsFor', () => {
  it('answers the biggest reason first, then fits the state', () => {
    expect(suggestionsFor('stretched', [{ feature: 'after' }])).toEqual(['eveningsOff', 'microBreaks', 'detach']);
    expect(suggestionsFor('steady', [])).toEqual(['shutdown', 'dayOff']);
  });

  it('puts talking to someone first when at risk', () => {
    const s = suggestionsFor('atRisk', [{ feature: 'sleep' }]);
    expect(s[0]).toBe('talk');
    expect(s).toContain('sleepFirst');
    expect(s).toContain('gentleSeason');
  });

  it('never repeats or runs long', () => {
    const s = suggestionsFor('strained', [{ feature: 'meetings' }]);
    expect(new Set(s).size).toBe(s.length);
    expect(s.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });
});

describe('the pet', () => {
  it('rests on strained and at-risk days, unless you showed up', () => {
    expect(petRests('strained')).toBe(true);
    expect(petRests('stretched')).toBe(false);
    expect(restingMood('waiting', true)).toBe('resting');
    expect(restingMood('happy', true)).toBe('happy');
    expect(restingMood('waiting', false)).toBe('waiting');
  });
});
