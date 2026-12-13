import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { normaliseHabit } from '../habits/habit';
import type { CheckIn } from '../habits/types';
import { coveredMinutes, HEALTH_DAYS, HEALTH_DEVICE, healthDays, healthFor, healthWrites, neededSources } from './health';

const TODAY = '2026-12-13';
const habit = (id: string, raw: Record<string, unknown>) => normaliseHabit(id, { name: id, startDay: '2026-01-01', ...raw }, TODAY);
const steps = habit('walk', { kind: 'count', target: 8000, health: 'steps' });
const gym = habit('gym', { kind: 'minutes', target: 30, health: 'exercise' });
const row = (habitId: string, day: string, amount: number, device = HEALTH_DEVICE): CheckIn => ({
  habitId,
  day,
  device,
  amount,
  tiny: false,
  at: 0,
});

describe('linking a habit', () => {
  it('only keeps a source that fits the kind', () => {
    expect(healthFor('count', 'steps')).toBe('steps');
    expect(healthFor('minutes', 'steps')).toBe('');
    expect(healthFor('check', 'exercise')).toBe('');
    expect(habit('x', { kind: 'check', health: 'steps' }).health).toBe('');
    expect(habit('y', { kind: 'minutes', health: 'heart' }).health).toBe('');
    expect(gym.health).toBe('exercise');
  });

  it('lists the sources that active linked habits need', () => {
    expect(neededSources([steps, gym, habit('z', { kind: 'check' })])).toEqual(['steps', 'exercise']);
    expect(neededSources([{ ...steps, archived: true }])).toEqual([]);
  });

  it('reads the last week, oldest first', () => {
    const days = healthDays(TODAY);
    expect(days).toHaveLength(HEALTH_DAYS);
    expect(days[0]).toBe(addDays(TODAY, -6));
    expect(days.at(-1)).toBe(TODAY);
  });
});

describe('healthWrites', () => {
  it('writes only what changed, rounds, and removes a day that went to zero', () => {
    const readings = {
      steps: new Map([
        ['2026-12-12', 6400.4],
        [TODAY, 1200],
      ]),
    };
    const existing = [row('walk', '2026-12-12', 6400), row('walk', '2026-12-11', 300), row('walk', TODAY, 50, 'phone')];
    expect(healthWrites([steps, gym], readings, existing, TODAY)).toEqual([
      { habitId: 'walk', day: '2026-12-11', amount: 0 },
      { habitId: 'walk', day: TODAY, amount: 1200 },
    ]);
  });

  it('leaves alone sources that were not read and days before the habit started', () => {
    const late = { ...gym, startDay: '2026-12-12' };
    const readings = {
      exercise: new Map([
        ['2026-12-10', 40],
        ['2026-12-12', 25],
      ]),
    };
    expect(healthWrites([steps, late], readings, [], TODAY)).toEqual([{ habitId: 'gym', day: '2026-12-12', amount: 25 }]);
  });

  it('on iPhone, a reading of 0 leaves the row alone', () => {
    const readings = { steps: new Map([[TODAY, 0]]) };
    const existing = [row('walk', TODAY, 900), row('walk', '2026-12-12', 400)];
    expect(healthWrites([steps], readings, existing, TODAY, { keepOnZero: true })).toEqual([]);
    expect(healthWrites([steps], readings, existing, TODAY)).toHaveLength(2);
  });

  it('writing the result then reading the same numbers again changes nothing', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 6 }), fc.integer({ min: 0, max: 30000 }))), (raw) => {
        const reading = new Map(raw.map(([back, n]) => [addDays(TODAY, -back), n] as const));
        const first = healthWrites([steps], { steps: reading }, [], TODAY);
        const after = first.filter((w) => w.amount > 0).map((w) => row(w.habitId, w.day, w.amount));
        expect(healthWrites([steps], { steps: reading }, after, TODAY)).toEqual([]);
      }),
    );
  });
});

describe('coveredMinutes', () => {
  const MIN = 60_000;
  const at = (m: number) => m * MIN;

  it('counts overlapping workouts once and clips them to the day', () => {
    const spans = [
      { start: at(10), end: at(40) },
      { start: at(30), end: at(50) },
      { start: at(-20), end: at(5) },
      { start: at(1430), end: at(1500) },
    ];
    expect(coveredMinutes(spans, 0, at(1440))).toBe(40 + 5 + 10);
    expect(coveredMinutes([], 0, at(1440))).toBe(0);
    expect(coveredMinutes([{ start: at(5), end: at(3) }], 0, at(1440))).toBe(0);
  });

  it('is never more than the day or the plain sum, and never less than the longest workout', () => {
    const span = fc
      .tuple(fc.integer({ min: -100, max: 1500 }), fc.integer({ min: 0, max: 300 }))
      .map(([s, len]) => ({ start: at(s), end: at(s + len) }));
    fc.assert(
      fc.property(fc.array(span, { maxLength: 12 }), (spans) => {
        const day = coveredMinutes(spans, 0, at(1440));
        const clipped = spans.map((s) => Math.max(0, Math.min(s.end, at(1440)) - Math.max(s.start, 0)) / MIN);
        expect(day).toBeLessThanOrEqual(1440);
        expect(day).toBeLessThanOrEqual(Math.round(clipped.reduce((a, b) => a + b, 0)));
        expect(day).toBeGreaterThanOrEqual(Math.round(Math.max(0, ...clipped)));
      }),
    );
  });
});
