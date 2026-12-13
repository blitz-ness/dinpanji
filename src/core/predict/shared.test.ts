import { describe, expect, it } from 'vitest';
import { cleanShared } from './shared';

const good = { dataset: 'LifeSnaps', people: 71, trained: '2026-12-13', energy: [0.3, 0, 0.3, 0, 0.4, 0, 0.8, -0.3, -0.2] };

describe('shared weights', () => {
  it('keeps well-formed weights', () => {
    expect(cleanShared(good, 9)?.energy).toEqual(good.energy);
  });

  it('drops a vector of the wrong length or with a wild value, and keeps the rest', () => {
    const out = cleanShared({ ...good, mood: [1, 2], slip: { gap: 0.5, rate7: Number.NaN, rate28: 99 } }, 9);
    expect(out?.mood).toBeUndefined();
    expect(out?.slip).toEqual({ gap: 0.5 });
    expect(out?.energy).toEqual(good.energy);
  });

  it('is null when nothing usable is left or the source is unnamed', () => {
    expect(cleanShared(null, 9)).toBeNull();
    expect(cleanShared({ dataset: '', people: 71, trained: '' }, 9)).toBeNull();
    expect(cleanShared({ dataset: 'LifeSnaps', people: 71, trained: '', energy: [1] }, 9)).toBeNull();
  });
});
