import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { MAX_STEPS, normaliseHabit } from './habit';
import { allTicked, cleanSteps, normaliseTicks, toggleTick } from './routine';
import { HABIT_TEMPLATES, templateById } from './templates';

describe('routine steps', () => {
  it('keeps only real steps on a habit', () => {
    const habit = normaliseHabit('h', { name: 'Shutdown', steps: [' Check mail ', '', 3, 'Plan tomorrow'] }, '2026-12-13');
    expect(habit.steps).toEqual(['Check mail', 'Plan tomorrow']);
    expect(normaliseHabit('h', { name: 'Read' }, '2026-12-13').steps).toEqual([]);
    const many = normaliseHabit('h', { name: 'Long', steps: Array.from({ length: 20 }, (_, i) => `step ${i}`) }, '2026-12-13');
    expect(many.steps).toHaveLength(MAX_STEPS);
  });

  it('tidies typed steps', () => {
    expect(cleanSteps(['  a ', '', ' ', 'b'])).toEqual(['a', 'b']);
  });

  it('ticks and unticks steps, and is complete only with every step ticked', () => {
    let ticks: number[] = [];
    ticks = toggleTick(ticks, 2);
    ticks = toggleTick(ticks, 0);
    expect(ticks).toEqual([0, 2]);
    expect(allTicked(ticks, 3)).toBe(false);
    ticks = toggleTick(ticks, 1);
    expect(allTicked(ticks, 3)).toBe(true);
    expect(allTicked(toggleTick(ticks, 1), 3)).toBe(false);
    expect(allTicked([], 0)).toBe(false);
  });

  it('reads saved ticks safely for any input', () => {
    fc.assert(
      fc.property(fc.anything(), fc.integer({ min: 0, max: 10 }), (value, count) => {
        const ticks = normaliseTicks(value, count);
        expect(ticks.every((i) => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);
        expect(new Set(ticks).size).toBe(ticks.length);
      }),
    );
  });

  it('has a shutdown routine template with steps', () => {
    const shutdown = templateById('shutdown');
    expect(shutdown).toMatchObject({ timeOfDay: 'evening', kind: 'check' });
    expect(HABIT_TEMPLATES.every((t) => t.stepCount >= 0 && t.stepCount <= MAX_STEPS)).toBe(true);
    expect(shutdown?.stepCount).toBeGreaterThan(0);
    expect(new Set(HABIT_TEMPLATES.map((t) => t.id)).size).toBe(HABIT_TEMPLATES.length);
    expect(templateById('nope')).toBeUndefined();
  });
});
