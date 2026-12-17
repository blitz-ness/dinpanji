import { describe, expect, it } from 'vitest';

import { normaliseHabit } from '../habits/habit';
import type { HabitKind } from '../habits/types';
import { PlanBuilder } from './builder';
import { choosePlan, fitAmount, foundHabits, foundOthers } from './choose';
import type { ImportedHabit } from './types';

const TODAY = '2026-12-12';

function plan() {
  const b = new PlanBuilder();
  b.habit('Read');
  b.habit('Run');
  b.habit('Empty');
  b.amount('Read', '2026-12-01', 1);
  b.amount('Read', '2026-12-03', 1);
  b.amount('Read', '2026-12-20', 1);
  b.amount('Run', '2026-12-02', 1);
  b.rest('Run', '2026-12-04');
  const p = b.build('dinpanji');
  p.focus = [
    { habit: 'Read', day: '2026-12-01', start: 1, minutes: 25, device: 'd' },
    { habit: 'Run', day: '2026-12-01', start: 2, minutes: 25, device: 'd' },
    { habit: '', day: '2026-12-01', start: 3, minutes: 25, device: 'd' },
  ];
  p.dayLogs = [{ day: '2026-12-01', mood: 4, energy: 3, sleep: 450, word: '' }];
  p.lifeAreas = [{ id: 'a', name: 'Mind', emoji: '📚', order: 0 }];
  p.habitAreas = [{ habit: 'Read', areaId: 'a' }];
  p.birthYear = 1990;
  p.vo2Goal = 45;
  return p;
}

describe('choosing what to import', () => {
  it('lists each habit with its days up to today, also one with none', () => {
    expect(foundHabits(plan(), TODAY)).toEqual([
      { name: 'Read', days: 2, first: '2026-12-01', last: '2026-12-03' },
      { name: 'Run', days: 1, first: '2026-12-02', last: '2026-12-02' },
      { name: 'Empty', days: 0, first: null, last: null },
    ]);
  });

  it('counts what belongs to no habit, and only that', () => {
    expect(foundOthers(plan())).toEqual([
      { kind: 'checks', count: 1 },
      { kind: 'goals', count: 1 },
      { kind: 'focus', count: 1 },
    ]);
  });

  it('leaves out everything about a habit that was not chosen', () => {
    const p = choosePlan(plan(), new Set(['Read']), true);
    expect(p.habits.map((h) => h.name)).toEqual(['Read']);
    expect(new Set(p.days.map((d) => d.habit))).toEqual(new Set(['Read']));
    expect(p.rests).toEqual([]);
    expect(p.focus.map((f) => f.habit)).toEqual(['Read', '']);
    expect(p.dayLogs).toHaveLength(1);
    expect([p.birthYear, p.vo2Goal]).toEqual([1990, 45]);
  });

  it('leaves out everything else when that is turned off, but keeps the habits whole', () => {
    const p = choosePlan(plan(), new Set(['Read', 'Run']), false);
    expect(foundOthers(p)).toEqual([]);
    expect([p.birthYear, p.vo2Goal]).toEqual([0, 0]);
    expect(p.focus.map((f) => f.habit)).toEqual(['Read', 'Run']);
    expect(p.rests).toHaveLength(1);
  });
});

describe('a day joining a habit that is measured differently', () => {
  const from = (kind: HabitKind, target = 1, unit = ''): ImportedHabit => ({ name: 'A', kind, target, unit, archived: false });
  const to = (kind: HabitKind, target = 1, unit = '') => normaliseHabit('h', { name: 'B', kind, target, unit }, TODAY);
  const day = (amount: number, tiny = false) => ({ amount, tiny });

  it.each([
    ['the same unit keeps the amount', day(6), from('count', 8, 'Glasses'), to('count', 10, 'glasses'), day(6)],
    ['an unknown unit keeps the amount', day(20), from('count', 20), to('minutes', 30), day(20)],
    ['another unit keeps the share', day(4), from('count', 8, 'glasses'), to('count', 2000, 'ml'), day(1000)],
    ['a tick becomes the whole target', day(1), from('check'), to('minutes', 30), day(30)],
    ['a full amount becomes a tick', day(8), from('count', 8), to('check'), day(1)],
    ['a part of the target becomes a small version', day(3), from('count', 8), to('check'), day(0, true)],
    ['a part says nothing for a habit to break', day(3), from('count', 8), to('avoid'), day(0)],
    ['a small version stays one', day(0, true), from('check'), to('count', 8), day(0, true)],
  ])('%s', (_, d, a, b, expected) => expect(fitAmount(d, a, b)).toEqual(expected));
});
