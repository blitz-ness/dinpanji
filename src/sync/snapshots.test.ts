import * as fc from 'fast-check';
import { createMergeableStore } from 'tinybase/mergeable-store';
import { describe, expect, it } from 'vitest';

import { addDays } from '@/core/dates';

import { createSyncEngine } from './engine';
import { MemoryFolder } from './memoryTransport';
import {
  KEEP_DAYS,
  SNAPSHOT_FORMAT,
  SnapshotError,
  UNDO_SLOT,
  createMemoryShelf,
  daySlots,
  listSnapshots,
  parseSnapshot,
  restoreSnapshot,
  takeDailySnapshot,
} from './snapshots';

function storeWithHabit(id = 'a') {
  const store = createMergeableStore(id);
  store.setRow('habits', 'h1', { name: 'Read' });
  store.setRow('checkIns', 'h1|2026-12-12|a', { count: 1 });
  store.setValue('habitLimit', 5);
  return store;
}

describe('daily snapshots', () => {
  it('saves one copy a day and keeps the newest 14', () => {
    const store = storeWithHabit();
    const shelf = createMemoryShelf();
    expect(takeDailySnapshot({ store, shelf, day: '2026-12-01', device: 'a', now: 1 })).toBe(true);
    expect(takeDailySnapshot({ store, shelf, day: '2026-12-01', device: 'a', now: 2 })).toBe(false);
    for (let i = 1; i <= 20; i++) takeDailySnapshot({ store, shelf, day: addDays('2026-12-01', i), device: 'a' });
    const days = daySlots(shelf);
    expect(days).toHaveLength(KEEP_DAYS);
    expect(days[0]).toBe('2026-12-21');
    expect(days.at(-1)).toBe('2026-12-08');
  });

  it('keeps 14 whatever order days arrive in', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 60 }), { maxLength: 40 }), (offsets) => {
        const store = storeWithHabit();
        const shelf = createMemoryShelf();
        for (const offset of offsets) takeDailySnapshot({ store, shelf, day: addDays('2026-11-01', offset), device: 'a' });
        const unique = [...new Set(offsets)].sort((x, y) => y - x);
        expect(daySlots(shelf).length).toBeLessThanOrEqual(KEEP_DAYS);
        if (offsets.length > 0) expect(daySlots(shelf)).toContain(addDays('2026-11-01', unique[0] ?? 0));
      }),
    );
  });

  it('does not save an empty store, so a fresh install never pushes out real copies', () => {
    const shelf = createMemoryShelf();
    expect(takeDailySnapshot({ store: createMergeableStore('a'), shelf, day: '2026-12-01', device: 'a' })).toBe(false);
    expect(shelf.slots()).toEqual([]);
  });

  it('reports a copy that could not be saved', () => {
    const shelf = createMemoryShelf(0);
    expect(takeDailySnapshot({ store: storeWithHabit(), shelf, day: '2026-12-01', device: 'a' })).toBe(false);
  });

  it('rejects a day that is not a date', () => {
    expect(() => takeDailySnapshot({ store: storeWithHabit(), shelf: createMemoryShelf(), day: 'today', device: 'a' })).toThrow(
      SnapshotError,
    );
  });

  it('lists what each copy holds, newest first, skipping damaged ones', () => {
    const store = storeWithHabit();
    const shelf = createMemoryShelf();
    takeDailySnapshot({ store, shelf, day: '2026-12-01', device: 'a', now: 10 });
    store.setRow('habits', 'h2', { name: 'Walk' });
    takeDailySnapshot({ store, shelf, day: '2026-12-02', device: 'a', now: 20 });
    shelf.write('2026-12-03', '{"broken"');
    const { days, undo } = listSnapshots(shelf);
    expect(days.map((d) => d.slot)).toEqual(['2026-12-02', '2026-12-01']);
    expect(days[0]).toMatchObject({ takenAt: 20, rows: { habits: 2, checkIns: 1 } });
    expect(undo).toBeNull();
  });
});

describe('restoring', () => {
  it('brings back a deleted habit and can be undone', () => {
    const store = storeWithHabit();
    const shelf = createMemoryShelf();
    takeDailySnapshot({ store, shelf, day: '2026-12-01', device: 'a' });
    store.delRow('habits', 'h1');
    store.setRow('habits', 'h3', { name: 'New' });

    restoreSnapshot({ store, shelf, slot: '2026-12-01', device: 'a' });
    expect(store.getRowIds('habits')).toEqual(['h1']);
    expect(store.getValue('habitLimit')).toBe(5);
    expect(listSnapshots(shelf).undo).not.toBeNull();

    restoreSnapshot({ store, shelf, slot: UNDO_SLOT, device: 'a' });
    expect(store.getRowIds('habits')).toEqual(['h3']);
    expect(shelf.slots()).not.toContain(UNDO_SLOT);
  });

  it('wins over newer data on other devices once synced, deletions included', async () => {
    const folder = new MemoryFolder();
    const a = storeWithHabit('a');
    const b = createMergeableStore('b');
    const engineA = createSyncEngine({ store: a, device: 'a', transport: folder.transport() });
    const engineB = createSyncEngine({ store: b, device: 'b', transport: folder.transport() });
    await engineA.syncOnce();
    await engineB.syncOnce();

    const shelf = createMemoryShelf();
    takeDailySnapshot({ store: a, shelf, day: '2026-12-01', device: 'a' });
    // The mistake happens on device b and reaches a.
    b.delRow('habits', 'h1');
    b.setRow('habits', 'h9', { name: 'Added later' });
    await engineB.syncOnce();
    await engineA.syncOnce();
    expect(a.getRowIds('habits')).toEqual(['h9']);

    restoreSnapshot({ store: a, shelf, slot: '2026-12-01', device: 'a' });
    await engineA.syncOnce();
    await engineB.syncOnce();
    expect(b.getRowIds('habits')).toEqual(['h1']);
    expect(b.getTables()).toEqual(a.getTables());
  });

  it('refuses a missing copy, and stops if the current data cannot be saved first', () => {
    const store = storeWithHabit();
    expect(() => restoreSnapshot({ store, shelf: createMemoryShelf(), slot: '2026-12-01', device: 'a' })).toThrow('no such snapshot');
    const full = createMemoryShelf(1);
    takeDailySnapshot({ store, shelf: full, day: '2026-12-01', device: 'a' });
    store.delRow('habits', 'h1');
    expect(() => restoreSnapshot({ store, shelf: full, slot: '2026-12-01', device: 'a' })).toThrow(SnapshotError);
    expect(store.getRowIds('habits')).toEqual([]);
  });
});

describe('snapshot format', () => {
  const good = {
    format: SNAPSHOT_FORMAT,
    version: 1,
    slot: '2026-12-01',
    takenAt: 1,
    device: 'a',
    content: [{ habits: { h1: { name: 'Read' } } }, {}],
  };

  it('reads a good snapshot', () => {
    expect(parseSnapshot(JSON.stringify(good)).content[0]).toEqual(good.content[0]);
  });

  it.each([
    ['not json', '{'],
    ['other format', JSON.stringify({ ...good, format: 'x' })],
    ['newer version', JSON.stringify({ ...good, version: 2 })],
    ['bad content', JSON.stringify({ ...good, content: [{}] })],
    ['bad table', JSON.stringify({ ...good, content: [{ habits: [] }, {}] })],
    ['bad row', JSON.stringify({ ...good, content: [{ habits: { h1: 3 } }, {}] })],
    ['missing fields', JSON.stringify({ ...good, takenAt: 'x' })],
    ['array', '[]'],
  ])('rejects %s', (_name, text) => {
    expect(() => parseSnapshot(text)).toThrow(SnapshotError);
  });
});
