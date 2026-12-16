import { describe, expect, it } from 'vitest';

import { galaxyOf } from './galaxy';
import { MAX_SPOTS, settle, spotsFor, turnTo } from './planet';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `h${i}`);

describe('spotsFor', () => {
  it('keeps every habit on its own spot, all the way round at most', () => {
    for (const n of [1, 5, 8, 12]) {
      const spots = spotsFor(ids(n), null);
      expect(spots.map((s) => s.id)).toEqual(ids(n));
      expect(new Set(spots.map((s) => s.angle % 360)).size).toBe(n);
    }
    expect(spotsFor([], null)).toEqual([]);
  });

  it('always has room for the next habit when there are too many', () => {
    for (let next = 0; next < 30; next++) {
      const spots = spotsFor(ids(30), `h${next}`);
      expect(spots).toHaveLength(MAX_SPOTS);
      expect(spots.some((s) => s.id === `h${next}`)).toBe(true);
    }
  });
});

describe('turnTo', () => {
  it('brings the spot to its stop the short way round', () => {
    for (const now of [-700, -50, 0, 17, 350, 1000]) {
      for (const angle of [0, 50, 190, 330]) {
        const turned = turnTo(now, angle, 17);
        expect((((angle + turned - 17) % 360) + 360) % 360).toBeCloseTo(0);
        expect(Math.abs(turned - now)).toBeLessThanOrEqual(180);
      }
    }
  });
});

describe('settle', () => {
  const spots = spotsFor(ids(4), null); // 0, 50, 100 and 150 degrees
  const all = new Set(ids(4));

  it('goes to the neighbour on a short swipe, left for the next and right for the one before', () => {
    expect(settle(spots, all, 'h1', -15)).toEqual({ id: 'h2', turn: -50 });
    expect(settle(spots, all, 'h1', 15)).toEqual({ id: 'h0', turn: 50 });
  });

  it('goes further on a long spin, skips finished habits and keeps going round at the end', () => {
    expect(settle(spots, all, 'h0', -95)).toEqual({ id: 'h2', turn: -100 });
    expect(settle(spots, new Set(['h0', 'h3']), 'h0', -15)).toEqual({ id: 'h3', turn: -150 });
    expect(settle(spots, all, 'h3', -15)).toEqual({ id: 'h0', turn: -210 });
  });

  it('falls back after a nudge or with nowhere else to go', () => {
    expect(settle(spots, all, 'h1', 5)).toBeNull();
    expect(settle(spots, new Set(['h1']), 'h1', -60)).toBeNull();
    expect(settle(spots, all, 'gone', -60)).toBeNull();
  });
});

describe('galaxyOf', () => {
  const day = (n: number, done: number, planned = 4) => ({ day: `2026-11-${String(n).padStart(2, '0')}`, done, planned });

  it('has a planet for each day with something done, newest in the middle, and no gaps', () => {
    const planets = galaxyOf([day(1, 2), day(2, 0), day(3, 4)]);
    expect(planets.map((p) => p.day)).toEqual(['2026-11-03', '2026-11-01']);
    expect(planets[0]).toMatchObject({ x: 0, y: 0, share: 1 });
    expect(planets[1]!.share).toBe(0.5);
  });

  it('keeps planets inside the picture and apart from each other', () => {
    const planets = galaxyOf(Array.from({ length: 90 }, (_, i) => ({ day: `d${i}`, done: 1, planned: 0 })));
    for (const [i, p] of planets.entries()) {
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(1);
      expect(p.share).toBe(1);
      for (const q of planets.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.1);
    }
  });
});
