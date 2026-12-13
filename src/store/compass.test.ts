import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { addArea, linkHabitArea, removeArea, setAim, setAimDone, setCompassOn, updateArea } from './actions';
import { TABLES, VALUES, tableToAims, tableToAreas, tableToHabitAreas } from './rows';

describe('life compass', () => {
  it('adds up to six areas and renames them', () => {
    const store = createMergeableStore('a');
    const ids = ['Health', 'Work', 'Family', 'Faith', 'Money', 'Learning'].map((n) => addArea(store, n, '⭐'));
    expect(ids.every((id) => typeof id === 'string')).toBe(true);
    expect(addArea(store, 'Seventh', '')).toBeNull();
    expect(addArea(store, '   ', '')).toBeNull();
    updateArea(store, ids[0] as string, ' Body ', '💪 strong');
    const areas = tableToAreas(store.getTable(TABLES.areas));
    expect(areas).toHaveLength(6);
    expect(areas[0]).toMatchObject({ name: 'Body', emoji: '💪' });
    expect(areas.map((a) => a.name).slice(1)).toEqual(['Work', 'Family', 'Faith', 'Money', 'Learning']);
  });

  it('removes an area with its links, and keeps the aim', () => {
    const store = createMergeableStore('a');
    const id = addArea(store, 'Health', '') as string;
    linkHabitArea(store, 'run', id);
    linkHabitArea(store, 'read', 'other');
    setAim(store, '2026-Q4', 'Run a 10k', id);
    removeArea(store, id);
    expect(tableToHabitAreas(store.getTable(TABLES.habitAreas))).toEqual(new Map([['read', 'other']]));
    expect(tableToAims(store.getTable(TABLES.aims))).toEqual([{ period: '2026-Q4', text: 'Run a 10k', areaId: '', doneAt: 0 }]);
  });

  it('sets, completes and clears aims', () => {
    const store = createMergeableStore('a');
    setAim(store, '2026', '  Finish the degree ', '');
    setAimDone(store, '2026', 5);
    setAim(store, '2026', 'Finish the thesis', '');
    expect(tableToAims(store.getTable(TABLES.aims))).toEqual([{ period: '2026', text: 'Finish the thesis', areaId: '', doneAt: 5 }]);
    setAimDone(store, '2027', 5);
    expect(store.hasRow(TABLES.aims, '2027')).toBe(false);
    setAim(store, '2026', ' ', '');
    expect(store.hasRow(TABLES.aims, '2026')).toBe(false);
  });

  it('unlinks a habit', () => {
    const store = createMergeableStore('a');
    linkHabitArea(store, 'run', 'x');
    linkHabitArea(store, 'run', '');
    expect(store.hasRow(TABLES.habitAreas, 'run')).toBe(false);
  });

  it('merges an area added on each device', () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    addArea(a, 'Health', '');
    addArea(b, 'Work', '');
    a.merge(b);
    expect(
      tableToAreas(a.getTable(TABLES.areas))
        .map((x) => x.name)
        .sort(),
    ).toEqual(['Health', 'Work']);
  });

  it('is off until turned on', () => {
    const store = createMergeableStore('a');
    expect(store.getValue(VALUES.compassOn)).toBeUndefined();
    setCompassOn(store, true);
    expect(store.getValue(VALUES.compassOn)).toBe(true);
  });
});
