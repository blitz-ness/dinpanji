import { describe, expect, it } from 'vitest';

import en from '@/i18n/locales/areas.en.json';
import bn from '@/i18n/locales/areas.bn.json';

import { CHEER_LOOKS, cheerLook, nextCheer, PRAISES, type Cheer } from './cheer';

const done: Cheer = { kind: 'done', emoji: '💧', name: 'Drink water' };
const day: Cheer = { kind: 'dayDone', done: 3 };
const grew: Cheer = { kind: 'grew' };

describe('nextCheer', () => {
  it('shows the newest of two equal ones', () => {
    const other: Cheer = { ...done, name: 'Read' };
    expect(nextCheer(null, done)).toBe(done);
    expect(nextCheer(done, other)).toBe(other);
  });

  it('lets a bigger one take over, and never the other way round', () => {
    expect(nextCheer(done, day)).toBe(day);
    expect(nextCheer(day, done)).toBe(day);
    expect(nextCheer(day, grew)).toBe(grew);
    expect(nextCheer(grew, day)).toBe(grew);
  });
});

describe('cheerLook', () => {
  it('changes the move, entrance, shower, colour and words every time', () => {
    for (let n = 0; n < CHEER_LOOKS; n++) {
      const [a, b] = [cheerLook(n), cheerLook(n + 1)];
      for (const part of ['act', 'entrance', 'shower', 'tint', 'praise'] as const) expect(a[part]).not.toBe(b[part]);
    }
  });

  it('never repeats a whole look until the round is over', () => {
    const all = Array.from({ length: CHEER_LOOKS }, (_, n) => JSON.stringify(cheerLook(n)));
    expect(new Set(all).size).toBe(CHEER_LOOKS);
    expect(cheerLook(CHEER_LOOKS)).toEqual(cheerLook(0));
  });

  it('has words for every praise in both languages', () => {
    for (const words of [en, bn]) expect(Object.keys(words.cheer.praise)).toEqual(Array.from({ length: PRAISES }, (_, i) => String(i)));
  });
});
