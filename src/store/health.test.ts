import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { HEALTH_DEVICE } from '@/core/health/health';

import { applyCheckIn, applyHealthWrites } from './actions';
import { TABLES, tableToCheckIns } from './rows';

const DAY = '2026-12-13';

describe('applyHealthWrites', () => {
  it('keeps one Health Connect row per habit and day, beside hand-made check-ins', () => {
    const store = createMergeableStore('a');
    applyCheckIn(store, 'walk', DAY, 'phone', { type: 'add', amount: 100 }, 1);
    applyHealthWrites(store, [{ habitId: 'walk', day: DAY, amount: 5000 }], 2);
    applyHealthWrites(store, [{ habitId: 'walk', day: DAY, amount: 6000 }], 3);
    const rows = tableToCheckIns(store.getTable(TABLES.checkIns));
    expect(rows.map((r) => [r.device, r.amount]).sort()).toEqual([
      [HEALTH_DEVICE, 6000],
      ['phone', 100],
    ]);
    applyHealthWrites(store, [{ habitId: 'walk', day: DAY, amount: 0 }], 4);
    expect(tableToCheckIns(store.getTable(TABLES.checkIns)).map((r) => r.device)).toEqual(['phone']);
  });

  it("doesn't double count when two phones read the same steps", () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    applyHealthWrites(a, [{ habitId: 'walk', day: DAY, amount: 5000 }], 1);
    applyHealthWrites(b, [{ habitId: 'walk', day: DAY, amount: 5200 }], 2);
    a.merge(b);
    const rows = tableToCheckIns(a.getTable(TABLES.checkIns));
    expect(rows).toHaveLength(1);
  });
});
