import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import {
  addPlanItem,
  blockDailyOne,
  movePlanItems,
  removePlanItem,
  setDailyDone,
  setDailyOne,
  setPlanCap,
  setPlanDone,
  setPlanOn,
  updatePlanItem,
} from './actions';
import { TABLES, VALUES, planItemToRow, tableToPlanItems } from './rows';

const DAY = '2026-12-13';

describe('day planner', () => {
  it('captures to the inbox, plans it and ticks it off', () => {
    const store = createMergeableStore('a');
    expect(addPlanItem(store, '   ', '', 1)).toBeNull();
    const id = addPlanItem(store, ' Email  the dean ', '', 1) as string;
    movePlanItems(store, [id], DAY);
    updatePlanItem(store, id, { start: 547, minutes: 50, deep: true, text: ' ' });
    setPlanDone(store, id, 9);
    expect(tableToPlanItems(store.getTable(TABLES.plan))).toEqual([
      { id, text: 'Email the dean', day: DAY, start: 540, minutes: 50, deep: true, doneAt: 9, areaId: '', createdAt: 1 },
    ]);
  });

  it('drops the time when a task moves to another day', () => {
    const store = createMergeableStore('a');
    const id = addPlanItem(store, 'Gym', DAY, 1) as string;
    updatePlanItem(store, id, { start: 1080 });
    movePlanItems(store, [id, 'gone'], '2026-12-14');
    expect(store.getRow(TABLES.plan, id)).toMatchObject({ day: '2026-12-14', start: -1 });
    expect(store.hasRow(TABLES.plan, 'gone')).toBe(false);
    removePlanItem(store, id);
    expect(store.hasRow(TABLES.plan, id)).toBe(false);
  });

  it('merges a tick on one device with a new time on another', () => {
    const a = createMergeableStore('a');
    const id = addPlanItem(a, 'Write', DAY, 1) as string;
    const b = createMergeableStore('b');
    b.merge(a);
    setPlanDone(a, id, 5);
    updatePlanItem(b, id, { start: 600 });
    a.merge(b);
    expect(tableToPlanItems(a.getTable(TABLES.plan))[0]).toMatchObject({ doneAt: 5, start: 600 });
  });

  it('keeps where a task stands on the important and urgent grid', () => {
    const store = createMergeableStore('a');
    const id = addPlanItem(store, 'Write', DAY, 1) as string;
    updatePlanItem(store, id, { important: true, urgent: false });
    const [item] = tableToPlanItems(store.getTable(TABLES.plan));
    expect(item).toMatchObject({ important: true, urgent: false });
    expect(tableToPlanItems({ [id]: planItemToRow(item!) })).toEqual([item]);
  });

  describe("the one thing's own block", () => {
    const id = `one|${DAY}`;
    const setUp = () => {
      const store = createMergeableStore('a');
      setDailyOne(store, DAY, 'Write', false);
      blockDailyOne(store, DAY, 540, 1);
      return store;
    };

    it('keeps the words and the tick the same in both places', () => {
      const store = setUp();
      expect(store.getRow(TABLES.plan, id)).toMatchObject({ text: 'Write', start: 540, minutes: 90, deep: true, day: DAY });
      setPlanDone(store, id, 7);
      expect(store.getCell(TABLES.daily, DAY, 'doneAt')).toBe(7);
      setDailyDone(store, DAY, 0);
      expect(store.getCell(TABLES.plan, id, 'doneAt')).toBe(0);
      setDailyOne(store, DAY, 'Write two pages', false);
      expect(store.getCell(TABLES.plan, id, 'text')).toBe('Write two pages');
      updatePlanItem(store, id, { text: 'Write one page' });
      expect(store.getCell(TABLES.daily, DAY, 'text')).toBe('Write one page');
      setDailyOne(store, DAY, '', false);
      expect(store.hasRow(TABLES.plan, id)).toBe(false);
    });

    it('is a task like any other once it moves to another day', () => {
      const store = setUp();
      movePlanItems(store, [id], '2026-12-14');
      setPlanDone(store, id, 7);
      expect(store.getCell(TABLES.daily, DAY, 'doneAt')).toBe(0);
      expect(store.getCell(TABLES.plan, id, 'doneAt')).toBe(7);
      setDailyOne(store, DAY, '', false);
      expect(store.hasRow(TABLES.plan, id)).toBe(true);
    });

    it('makes nothing without a one thing', () => {
      const store = createMergeableStore('a');
      blockDailyOne(store, DAY, 540, 1);
      expect(store.getTable(TABLES.plan)).toEqual({});
    });
  });

  it('keeps settings in range', () => {
    const store = createMergeableStore('a');
    setPlanOn(store, true);
    setPlanCap(store, 5000);
    expect(store.getValue(VALUES.planOn)).toBe(true);
    expect(store.getValue(VALUES.planCap)).toBe(720);
  });
});
