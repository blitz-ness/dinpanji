import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { normaliseHabit } from '@/core/habits/habit';
import { urgeId, type Urge } from '@/core/habits/urges';

import { applyCheckIn, createHabit, deleteHabit, logUrge, removeUrge } from './actions';
import { TABLES, tableToCheckIns, tableToUrges } from './rows';

const TODAY = '2026-12-13';

function setup() {
  const store = createMergeableStore('a');
  const { id: _id, order: _order, ...draft } = normaliseHabit('x', { name: 'No sugar', kind: 'avoid' }, TODAY);
  const habitId = createHabit(store, draft);
  return { store, habitId };
}

function urge(habitId: string, at: number, slipped: boolean): Urge {
  return { id: urgeId('a', at), habitId, day: TODAY, at, device: 'a', slipped, trigger: slipped ? 'stress' : '' };
}

describe('urges in the store', () => {
  it('keeps an urge let pass without touching the day, and logs it once', () => {
    const { store, habitId } = setup();
    applyCheckIn(store, habitId, TODAY, 'a', { type: 'add', amount: 1 }, 1);
    logUrge(store, urge(habitId, 10, false));
    logUrge(store, urge(habitId, 10, false));
    expect(tableToUrges(store.getTable(TABLES.urges))).toHaveLength(1);
    expect(tableToCheckIns(store.getTable(TABLES.checkIns))).toHaveLength(1);
  });

  it('takes back the day\'s "held back" from every device when a slip is logged', () => {
    const { store, habitId } = setup();
    applyCheckIn(store, habitId, TODAY, 'a', { type: 'add', amount: 1 }, 1);
    applyCheckIn(store, habitId, TODAY, 'b', { type: 'add', amount: 1 }, 2);
    logUrge(store, urge(habitId, 20, true));
    expect(tableToCheckIns(store.getTable(TABLES.checkIns))).toEqual([]);
    expect(tableToUrges(store.getTable(TABLES.urges))[0]).toMatchObject({ slipped: true, trigger: 'stress' });
  });

  it('removes an urge logged by mistake, and every urge when the habit is deleted', () => {
    const { store, habitId } = setup();
    logUrge(store, urge(habitId, 10, false));
    logUrge(store, urge(habitId, 20, true));
    removeUrge(store, urgeId('a', 10));
    expect(tableToUrges(store.getTable(TABLES.urges)).map((u) => u.at)).toEqual([20]);
    deleteHabit(store, habitId);
    expect(tableToUrges(store.getTable(TABLES.urges))).toEqual([]);
  });
});
