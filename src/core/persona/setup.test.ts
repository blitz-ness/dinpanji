import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY } from '../test/fixtures';
import { DEFAULT_PERSONA } from './persona';
import { askAboutDay } from './setup';

describe('askAboutDay', () => {
  const set = { ...DEFAULT_PERSONA, setOn: TODAY };

  it('waits a few days, then asks about a day that is still a guess', () => {
    expect(askAboutDay(set, TODAY)).toBe(false);
    expect(askAboutDay(set, addDays(TODAY, 2))).toBe(false);
    expect(askAboutDay(set, addDays(TODAY, 3))).toBe(true);
  });

  it('never asks before set-up, or once any of it was answered', () => {
    const later = addDays(TODAY, 30);
    expect(askAboutDay(null, later)).toBe(false);
    expect(askAboutDay(DEFAULT_PERSONA, later)).toBe(false);
    expect(askAboutDay({ ...set, wake: '05:00' }, later)).toBe(false);
    expect(askAboutDay({ ...set, best: 'evening' }, later)).toBe(false);
  });
});
