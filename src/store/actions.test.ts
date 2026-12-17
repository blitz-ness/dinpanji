import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { buildLogs, logFor } from '@/core/habits/log';
import { normaliseHabit } from '@/core/habits/habit';

import {
  applyCheckIn,
  arrangeByReminder,
  arrangeHabits,
  changeAmount,
  checkInTiny,
  clearDay,
  createHabit,
  deleteHabit,
  saveReview,
  setInstead,
  setPact,
  setRestDay,
  updateHabit,
} from './actions';
import { TABLES, VALUES, tableToCheckIns, tableToHabits, tableToRests, tableToReviews } from './rows';

const DAY = '2026-12-12';

function newHabit(name: string) {
  const { id: _id, order: _order, ...rest } = normaliseHabit('x', { name, kind: 'count', target: 8 }, DAY);
  return rest;
}

function total(store: ReturnType<typeof createMergeableStore>, habitId: string) {
  return logFor(buildLogs(tableToCheckIns(store.getTable(TABLES.checkIns)), []), habitId).totals.get(DAY)?.amount ?? 0;
}

describe('store actions', () => {
  it("saves the person's own order, writes only what changed, and skips a habit that is gone", () => {
    const store = createMergeableStore('a');
    const [a, b, c] = ['Water', 'Read', 'Walk'].map((name) => createHabit(store, newHabit(name))) as [string, string, string];
    const part = tableToHabits(store.getTable(TABLES.habits), DAY)[0]!.timeOfDay;
    const changed: string[] = [];
    store.addCellListener(TABLES.habits, null, null, (_s, _t, row, cell) => changed.push(`${row}.${cell}`));
    arrangeHabits(store, [
      { id: a, timeOfDay: part, order: 0 },
      { id: c, timeOfDay: 'evening', order: 1 },
      { id: 'gone', timeOfDay: part, order: 5 },
      { id: b, timeOfDay: part, order: 2 },
    ]);
    expect(changed.sort()).toEqual([`${b}.order`, `${c}.order`, `${c}.timeOfDay`].sort());
    expect(tableToHabits(store.getTable(TABLES.habits), DAY).map((h) => h.name)).toEqual(['Water', 'Walk', 'Read']);
    expect(store.getValue(VALUES.habitsByHand)).toBe(true);
    arrangeByReminder(store);
    expect(store.getValue(VALUES.habitsByHand)).toBe(false);
  });

  it('lands two devices on one order after both moved habits', () => {
    const one = createMergeableStore('a');
    const ids = ['Water', 'Read', 'Walk'].map((name) => createHabit(one, newHabit(name)));
    const two = createMergeableStore('b');
    two.merge(one);
    const put = (order: number[]) => order.map((i, at) => ({ id: ids[i]!, timeOfDay: 'evening' as const, order: at }));
    arrangeHabits(one, put([2, 0, 1]));
    arrangeHabits(two, put([1, 2, 0]));
    one.merge(two);
    const names = (s: typeof one) => tableToHabits(s.getTable(TABLES.habits), DAY).map((h) => h.name);
    expect(names(one)).toEqual(names(two));
    expect(names(one)).toHaveLength(3);
  });

  it('creates, reads back and updates habits in order', () => {
    const store = createMergeableStore('a');
    const first = createHabit(store, newHabit('Water'));
    createHabit(store, newHabit('Read'));
    const habits = tableToHabits(store.getTable(TABLES.habits), DAY);
    expect(habits.map((h) => h.name)).toEqual(['Water', 'Read']);
    expect(habits[0]).toMatchObject({ id: first, kind: 'count', target: 8, schedule: { type: 'daily' } });

    updateHabit(store, { ...habits[0]!, name: 'Drink water', schedule: { type: 'perWeek', times: 4 } });
    expect(tableToHabits(store.getTable(TABLES.habits), DAY)[0]).toMatchObject({
      name: 'Drink water',
      schedule: { type: 'perWeek', times: 4 },
    });
  });

  it('keeps the linked habit and the pact when the form saves, until they are taken away', () => {
    const store = createMergeableStore('a');
    const id = createHabit(store, { ...newHabit('No sugar'), kind: 'avoid' });
    const read = () => tableToHabits(store.getTable(TABLES.habits), DAY)[0]!;
    const before = read();
    const pact = { friend: 'Rafi', from: DAY, until: DAY, stake: '' };
    setInstead(store, id, 'fruit');
    setPact(store, id, pact);
    updateHabit(store, { ...before, name: 'No sweets' });
    expect(read()).toMatchObject({ name: 'No sweets', insteadId: 'fruit', pact });
    setInstead(store, id, '');
    setPact(store, id, null);
    expect(read().insteadId).toBeUndefined();
    expect(read().pact).toBeUndefined();
  });

  it('adds and takes away without going below zero', () => {
    const store = createMergeableStore('a');
    changeAmount(store, 'h', DAY, 'a', 3, 1);
    changeAmount(store, 'h', DAY, 'a', -1, 2);
    expect(total(store, 'h')).toBe(2);
    changeAmount(store, 'h', DAY, 'a', -5, 3);
    expect(total(store, 'h')).toBe(0);
    expect(store.getRowCount(TABLES.checkIns)).toBe(0);
  });

  it('records the tiny version and clears the whole day', () => {
    const store = createMergeableStore('a');
    checkInTiny(store, 'h', DAY, 'a', 1);
    changeAmount(store, 'h', DAY, 'b', 2, 1);
    expect(tableToCheckIns(store.getTable(TABLES.checkIns)).some((c) => c.tiny)).toBe(true);
    clearDay(store, 'h', DAY);
    expect(store.getRowCount(TABLES.checkIns)).toBe(0);
  });

  it('keeps both devices check-ins when they merge', () => {
    const phone = createMergeableStore('phone');
    const laptop = createMergeableStore('laptop');
    applyCheckIn(phone, 'h', DAY, 'phone', { type: 'add', amount: 1 }, 1);
    applyCheckIn(laptop, 'h', DAY, 'laptop', { type: 'add', amount: 1 }, 2);
    phone.merge(laptop);
    expect(total(phone, 'h')).toBe(2);
    expect(total(laptop, 'h')).toBe(2);
  });

  it('takes from another device when this one has too little', () => {
    const store = createMergeableStore('a');
    changeAmount(store, 'h', DAY, 'b', 3, 1);
    changeAmount(store, 'h', DAY, 'a', -2, 2);
    expect(total(store, 'h')).toBe(1);
  });

  it('sets rest days and deletes a habit with its history', () => {
    const store = createMergeableStore('a');
    const id = createHabit(store, newHabit('Walk'));
    changeAmount(store, id, DAY, 'a', 1, 1);
    setRestDay(store, id, '2026-12-11', true);
    expect(tableToRests(store.getTable(TABLES.rests))).toEqual([{ habitId: id, day: '2026-12-11' }]);
    deleteHabit(store, id);
    expect(store.getRowCount(TABLES.habits)).toBe(0);
    expect(store.getRowCount(TABLES.checkIns)).toBe(0);
    expect(store.getRowCount(TABLES.rests)).toBe(0);
  });

  it('saves one weekly review per week and reads back only valid ones', () => {
    const store = createMergeableStore('a');
    saveReview(store, { weekStart: '2026-11-30', day: '2026-12-07', oneThing: 'Walk after lunch', note: '' });
    saveReview(store, { weekStart: '2026-11-30', day: '2026-12-08', oneThing: 'Walk after dinner', note: 'Rain' });
    store.setRow(TABLES.reviews, 'not-a-day', { day: DAY, oneThing: 'x', note: '' });
    store.setRow(TABLES.reviews, '2026-12-07', { day: DAY, oneThing: 'y'.repeat(500), note: 3 });
    const reviews = tableToReviews(store.getTable(TABLES.reviews));
    expect(reviews.map((r) => r.weekStart)).toEqual(['2026-11-30', '2026-12-07']);
    expect(reviews[0]).toEqual({ weekStart: '2026-11-30', day: '2026-12-08', oneThing: 'Walk after dinner', note: 'Rain' });
    expect(reviews[1]?.oneThing).toHaveLength(120);
    expect(reviews[1]?.note).toBe('');
  });
});
