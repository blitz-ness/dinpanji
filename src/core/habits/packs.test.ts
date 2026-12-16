import { describe, expect, it } from 'vitest';

import { DEFAULT_PERSONA, GOALS } from '../persona/persona';
import { TODAY } from '../test/fixtures';
import { firstHabits, packById, packHabits, packsFor, STARTER_PACKS, suggestedPacks } from './packs';
import { templateById } from './templates';

const t = (key: string) => key;

describe('starter packs', () => {
  it('have unique ids and real templates', () => {
    expect(new Set(STARTER_PACKS.map((p) => p.id)).size).toBe(STARTER_PACKS.length);
    for (const pack of STARTER_PACKS) {
      expect(pack.habits.length).toBeGreaterThan(0);
      for (const h of pack.habits) {
        expect(Boolean(h.template) !== Boolean(h.key)).toBe(true);
        if (h.template) expect(templateById(h.template)).toBeDefined();
      }
    }
  });

  it('fill in habits with reminders that fit the day', () => {
    const habits = packHabits(packById('sleep')!, { ...DEFAULT_PERSONA, wake: '07:00', sleep: '23:30' }, t, TODAY);
    expect(habits.map((h) => [h.name, h.reminders[0], h.timeOfDay])).toEqual([
      ['packs.habit.samewake.name', '07:00', 'morning'],
      ['packs.habit.daylight.name', '07:30', 'morning'],
      ['packs.habit.nocaffeine.name', '13:30', 'afternoon'],
      ['packs.habit.screensoff.name', '22:30', 'evening'],
    ]);
    const body = packHabits(packById('body')!, DEFAULT_PERSONA, t, TODAY);
    expect(body[1]).toMatchObject({ kind: 'count', target: 8, unit: 'packs.habit.water.unit' });
    expect(body[2]!.name).toBe('templates.hara.name');
    expect(body.every((h) => h.startDay === TODAY && !h.archived)).toBe(true);
  });

  it('put the packs that match the answers first', () => {
    const p = { ...DEFAULT_PERSONA, goals: ['sleep' as const, 'focus' as const], day: 'study' as const };
    // Studying most days puts the student pack ahead of the first goal's.
    expect(packsFor(p)[0]!.id).toBe('student');
    expect(suggestedPacks(p).map((x) => x.id)).toEqual(['student', 'sleep']);
    expect(packsFor({ ...p, day: 'home' })[0]!.id).toBe('sleep');
    expect(suggestedPacks({ ...DEFAULT_PERSONA, day: 'home' }).map((x) => x.id)).toEqual(['morning']);
    expect(packsFor(null)).toHaveLength(STARTER_PACKS.length);
  });

  it('has an eat well pack with no calorie counting', () => {
    const food = packById('food')!;
    const habits = packHabits(food, DEFAULT_PERSONA, (k) => k, TODAY);
    expect(habits.map((h) => h.emoji)).toEqual(['🥦', '🍎', '💧', '🥤', '🧂']);
    expect(habits.find((h) => h.emoji === '🥤')!.kind).toBe('avoid');
  });
});

describe('suggestedPacks with no goals', () => {
  it('still offers one pack on first set-up, so nobody finishes with no habits', () => {
    for (const day of ['study', 'work', 'home', 'mixed'] as const) {
      expect(suggestedPacks({ ...DEFAULT_PERSONA, goals: [], day })).toHaveLength(1);
    }
  });

  it('adds nothing unasked when an existing profile is edited', () => {
    expect(suggestedPacks({ ...DEFAULT_PERSONA, goals: [], setOn: TODAY })).toEqual([]);
  });
});

describe('firstHabits', () => {
  it('has real ideas for every goal, each due on the day it is added', () => {
    for (const goal of GOALS) {
      const ideas = firstHabits(goal, DEFAULT_PERSONA, t, TODAY);
      expect(ideas.length, goal).toBeGreaterThan(0);
      expect(new Set(ideas.map((h) => h.name)).size).toBe(ideas.length);
      for (const h of ideas) expect(h.schedule.type, h.name).not.toBe('weekdays');
    }
    expect(firstHabits('quit', DEFAULT_PERSONA, t, TODAY).map((h) => h.name)).toEqual([
      'packs.habit.nophonebed.name',
      'packs.habit.firsthour.name',
    ]);
  });

  it('finds every idea it names', () => {
    expect(GOALS.map((g) => firstHabits(g, DEFAULT_PERSONA, t, TODAY).length)).toEqual([3, 3, 3, 3, 3, 2, 1, 2]);
  });
});
