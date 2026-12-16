import { describe, expect, it } from 'vitest';

import { FOOD_HABITS } from '@/core/body/body';
import { STARTER_PACKS } from '@/core/habits/packs';
import { HABIT_TEMPLATES } from '@/core/habits/templates';
import { MONEY_HABITS } from '@/core/money/money';

import { ICON_GROUPS } from './choices';
import { drawingFor } from './emblems';

describe('drawingFor', () => {
  it('has a drawing for every icon the habit form offers', () => {
    const offered = ICON_GROUPS.flatMap((g) => g.emojis);
    expect(offered.length).toBeGreaterThan(100);
    expect(offered.filter((e) => !drawingFor(e))).toEqual([]);
    expect(new Set(offered).size).toBe(offered.length);
  });

  it('has a drawing for every habit the app itself suggests', () => {
    const suggested = [
      ...HABIT_TEMPLATES,
      ...STARTER_PACKS,
      ...STARTER_PACKS.flatMap((p) => p.habits),
      ...FOOD_HABITS,
      ...MONEY_HABITS,
    ].flatMap((x) => x.emoji ?? []);
    expect(suggested.filter((e) => !drawingFor(e))).toEqual([]);
  });

  it('ignores how an emoji is written, and leaves unknown ones alone', () => {
    expect(drawingFor('✍️')).toBe(drawingFor('✍'));
    expect(drawingFor('💪🏽')).toBe(drawingFor('💪'));
    expect(drawingFor('🏃‍♀️')).toBe(drawingFor('🏃'));
    expect(drawingFor('🦄')).toBeNull();
    expect(drawingFor('')).toBeNull();
    expect(drawingFor('constructor')).toBeNull();
  });
});
