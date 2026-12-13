import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { setDailyDone, setDailyFrog, setDailyOne } from './actions';
import { TABLES, tableToDailies } from './rows';

const DAY = '2026-12-13';

describe('daily one thing', () => {
  it('keeps it done when only the words change, and empty text takes it away', () => {
    const store = createMergeableStore('a');
    setDailyOne(store, DAY, '  Write   the report ', false);
    setDailyDone(store, DAY, 1000);
    setDailyOne(store, DAY, 'Write the whole report', true);
    expect(tableToDailies(store.getTable(TABLES.daily))).toEqual([{ day: DAY, text: 'Write the whole report', frog: true, doneAt: 1000 }]);
    setDailyFrog(store, DAY, false);
    setDailyDone(store, DAY, 0);
    expect(tableToDailies(store.getTable(TABLES.daily))[0]).toMatchObject({ frog: false, doneAt: 0 });
    setDailyOne(store, DAY, '   ', false);
    expect(store.hasRow(TABLES.daily, DAY)).toBe(false);
  });

  it('does nothing to a day without a one thing', () => {
    const store = createMergeableStore('a');
    setDailyDone(store, DAY, 1000);
    setDailyFrog(store, DAY, true);
    expect(store.getTable(TABLES.daily)).toEqual({});
  });

  it('merges a frog tag from one device with done from another', () => {
    const a = createMergeableStore('a');
    setDailyOne(a, DAY, 'Call the bank', false);
    const b = createMergeableStore('b');
    b.setMergeableContent(a.getMergeableContent());
    setDailyFrog(a, DAY, true);
    setDailyDone(b, DAY, 2000);
    a.merge(b);
    expect(tableToDailies(a.getTable(TABLES.daily))).toEqual([{ day: DAY, text: 'Call the bank', frog: true, doneAt: 2000 }]);
    expect(tableToDailies(b.getTable(TABLES.daily))).toEqual(tableToDailies(a.getTable(TABLES.daily)));
  });
});
