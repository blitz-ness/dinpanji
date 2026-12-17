import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { setDayLogField, setDayLogOn } from './actions';
import { TABLES, VALUES, tableToDayLogs } from './rows';

const DAY = '2026-12-13';

describe('daily check-in', () => {
  it('saves each field as it is tapped, and removes a day left empty', () => {
    const store = createMergeableStore('a');
    setDayLogField(store, DAY, 'mood', 4);
    setDayLogField(store, DAY, 'sleep', 445);
    setDayLogField(store, DAY, 'word', '  rainy ');
    expect(tableToDayLogs(store.getTable(TABLES.daylog))).toEqual([{ day: DAY, mood: 4, energy: 0, sleep: 445, word: 'rainy' }]);
    setDayLogField(store, DAY, 'mood', 0);
    setDayLogField(store, DAY, 'sleep', 0);
    setDayLogField(store, DAY, 'word', ' ');
    expect(store.hasRow(TABLES.daylog, DAY)).toBe(false);
  });

  it('ignores values out of range', () => {
    const store = createMergeableStore('a');
    setDayLogField(store, DAY, 'energy', 9);
    expect(store.hasRow(TABLES.daylog, DAY)).toBe(false);
  });

  it('merges mood from one device with sleep from another', () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    setDayLogField(a, DAY, 'mood', 3);
    setDayLogField(b, DAY, 'sleep', 480);
    a.merge(b);
    expect(tableToDayLogs(a.getTable(TABLES.daylog))).toEqual([{ day: DAY, mood: 3, energy: 0, sleep: 480, word: '' }]);
    expect(tableToDayLogs(b.getTable(TABLES.daylog))).toEqual(tableToDayLogs(a.getTable(TABLES.daylog)));
  });

  it('is off until turned on', () => {
    const store = createMergeableStore('a');
    expect(store.getValue(VALUES.dayLogOn)).toBeUndefined();
    setDayLogOn(store, true);
    expect(store.getValue(VALUES.dayLogOn)).toBe(true);
  });
});
