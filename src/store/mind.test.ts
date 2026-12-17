import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { promptFor } from '@/core/reflect/reflect';

import {
  addDistraction,
  addUndone,
  removeDistraction,
  removeUndone,
  setBirthYear,
  setKept,
  setOffline,
  setPhoneLimit,
  setReflection,
} from './actions';
import { TABLES, VALUES, tableToAttention, tableToDistractions, tableToReflections, tableToUndone } from './rows';

const DAY = '2026-12-13';

describe('attention and reflection', () => {
  it('keeps a day of attention in separate cells that merge', () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    setPhoneLimit(a, DAY, 50);
    setOffline(b, DAY, 1203, 90);
    b.merge(a);
    setKept(b, DAY, 1);
    a.merge(b);
    expect(tableToAttention(a.getTable(TABLES.attention))).toEqual([
      { day: DAY, phoneLimit: 50, kept: 1, offlineStart: 1203, offlineMinutes: 90 },
    ]);
    setOffline(a, DAY, -1, 60);
    expect(tableToAttention(a.getTable(TABLES.attention))[0]?.offlineStart).toBe(-1);
  });

  it('notes distractions and undone items', () => {
    const store = createMergeableStore('a');
    const id = addDistraction(store, DAY, 'bored', '  emails ', 5);
    expect(tableToDistractions(store.getTable(TABLES.distractions))).toEqual([{ id, day: DAY, at: 5, trigger: 'bored', text: 'emails' }]);
    removeDistraction(store, id);
    expect(addUndone(store, ' ', 1)).toBeNull();
    const u = addUndone(store, 'Run a marathon', 1) as string;
    expect(tableToUndone(store.getTable(TABLES.undone))).toHaveLength(1);
    removeUndone(store, u);
    expect(store.getTable(TABLES.undone)).toEqual({});
  });

  it('saves the evening answer with its question and forgets a bad birth year', () => {
    const store = createMergeableStore('a');
    setReflection(store, DAY, ' A walk by the river ');
    expect(tableToReflections(store.getTable(TABLES.reflections))).toEqual([
      { day: DAY, prompt: promptFor(DAY), text: 'A walk by the river' },
    ]);
    setReflection(store, DAY, '');
    expect(store.getTable(TABLES.reflections)).toEqual({});
    setBirthYear(store, 1988, DAY);
    expect(store.getValue(VALUES.birthYear)).toBe(1988);
    setBirthYear(store, 0, DAY);
    expect(store.hasValue(VALUES.birthYear)).toBe(false);
  });
});
