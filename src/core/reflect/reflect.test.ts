import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import {
  cleanBirthYear,
  cleanReflection,
  lifeWeeks,
  normaliseReflection,
  normaliseUndone,
  PASSAGE_COUNT,
  passageFor,
  PROMPT_COUNT,
  promptFor,
} from './reflect';
import bn from '@/i18n/locales/areas.bn.json';
import en from '@/i18n/locales/areas.en.json';

const TODAY = '2026-12-13';

describe('reflection', () => {
  it('rotates the question, one a day, the same everywhere', () => {
    expect(promptFor('2026-01-01')).toBe(0);
    expect(promptFor('2026-01-19')).toBe(0);
    expect(promptFor('2025-12-31')).toBe(PROMPT_COUNT - 1);
    fc.assert(
      fc.property(fc.integer({ min: -5000, max: 5000 }), (n) => {
        const p = promptFor(addDays(TODAY, n));
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThan(PROMPT_COUNT);
        expect(promptFor(addDays(TODAY, n + 1))).toBe((p + 1) % PROMPT_COUNT);
      }),
    );
  });

  it('reads answers and the undone list', () => {
    expect(cleanReflection('  a\r\n\n\n\nb  ')).toBe('a\n\nb');
    expect(normaliseReflection(TODAY, { text: 'calm', prompt: 99 })).toEqual({ day: TODAY, prompt: promptFor(TODAY), text: 'calm' });
    expect(normaliseReflection(TODAY, { text: ' ' })).toBeNull();
    expect(normaliseUndone('u', { text: ' Learn piano ', at: 3 })).toEqual({ id: 'u', text: 'Learn piano', at: 3 });
  });

  it('counts a life in weeks from the birth year', () => {
    expect(cleanBirthYear(1990, TODAY)).toBe(1990);
    expect(cleanBirthYear(2030, TODAY)).toBe(0);
    expect(lifeWeeks(0, TODAY)).toBeNull();
    const w = lifeWeeks(1990, TODAY);
    expect(w?.total).toBe(4160);
    expect(w?.years).toBe(36);
    expect(w?.lived).toBe(Math.floor(13314 / 7));
  });

  it('reads every passage once in four weeks', () => {
    const month = Array.from({ length: PASSAGE_COUNT }, (_, n) => passageFor(addDays('2025-12-20', n)));
    expect(new Set(month).size).toBe(PASSAGE_COUNT);
    for (const n of month) {
      for (const texts of [en, bn]) expect(texts.passage[String(n) as '0'].text).toBeTruthy();
    }
  });
});
