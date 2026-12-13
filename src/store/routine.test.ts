import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { normaliseHabit } from '@/core/habits/habit';

import { createHabit } from './actions';
import { TABLES, tableToHabits } from './rows';

const TODAY = '2026-12-13';

describe('routine steps in the store', () => {
  it('saves a habit with its steps and reads them back, and reads an older habit as having none', () => {
    const store = createMergeableStore('a');
    const { id: _id, order: _order, ...draft } = normaliseHabit('x', { name: 'Shutdown', steps: ['Check mail', 'Plan tomorrow'] }, TODAY);
    const id = createHabit(store, draft);
    store.setRow(TABLES.habits, 'old', { name: 'Read', kind: 'check' });
    const habits = tableToHabits(store.getTable(TABLES.habits), TODAY);
    expect(habits.find((h) => h.id === id)?.steps).toEqual(['Check mail', 'Plan tomorrow']);
    expect(habits.find((h) => h.id === 'old')?.steps).toEqual([]);
  });
});
