import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { addPlanItem, movePlanItems, removePlanItem, setPlanCap, setPlanDone, setPlanOn, updatePlanItem } from './actions';
import { TABLES, VALUES, tableToPlanItems } from './rows';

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

  it('keeps settings in range', () => {
    const store = createMergeableStore('a');
    setPlanOn(store, true);
    setPlanCap(store, 5000);
    expect(store.getValue(VALUES.planOn)).toBe(true);
    expect(store.getValue(VALUES.planCap)).toBe(720);
  });
});
