import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { addMove, removeMove, setBodyRest, setBodyTarget, setFitness, setHealthMoves } from './actions';
import { TABLES, VALUES, tableToMoves, tableToRestDays, tableToRests } from './rows';

const DAY = '2026-12-13';

describe('body and rest', () => {
  it('keeps a VO2 max goal and a typed reading in range, and 0 for none', () => {
    const store = createMergeableStore('a');
    setFitness(store, 'goal', 44.4);
    setFitness(store, 'own', 500);
    expect([store.getValue(VALUES.vo2Goal), store.getValue(VALUES.vo2Own)]).toEqual([44, 85]);
    setFitness(store, 'own', Number.NaN);
    expect(store.getValue(VALUES.vo2Own)).toBe(0);
  });

  it('logs moves and keeps targets in range', () => {
    const store = createMergeableStore('a');
    expect(addMove(store, DAY, 'strength', 0, 1)).toBeNull();
    const id = addMove(store, DAY, 'strength', 25.6, 1) as string;
    expect(tableToMoves(store.getTable(TABLES.moves))).toEqual([{ id, day: DAY, kind: 'strength', minutes: 26, at: 1 }]);
    removeMove(store, id);
    expect(store.getTable(TABLES.moves)).toEqual({});
    setBodyTarget(store, 'endurance', 2000);
    setBodyTarget(store, 'strength', 0);
    expect(store.getValue(VALUES.targetEndurance)).toBe(600);
    expect(store.getValue(VALUES.targetStrength)).toBe(1);
  });

  it('replaces a day read from Health instead of adding to it', () => {
    const store = createMergeableStore('a');
    expect(setHealthMoves(store, [{ day: DAY, minutes: 30 }], 1)).toBe(1);
    expect(setHealthMoves(store, [{ day: DAY, minutes: 30 }], 2)).toBe(0);
    setHealthMoves(store, [{ day: DAY, minutes: 45 }], 3);
    expect(tableToMoves(store.getTable(TABLES.moves))).toEqual([{ id: `health|${DAY}`, day: DAY, kind: 'endurance', minutes: 45, at: 3 }]);
    setHealthMoves(store, [{ day: DAY, minutes: 0 }], 4);
    expect(store.getTable(TABLES.moves)).toEqual({});
  });

  it('rests every given habit with the day and takes it back', () => {
    const store = createMergeableStore('a');
    setBodyRest(store, DAY, true, ['h1', 'h2']);
    expect(tableToRestDays(store.getTable(TABLES.restDays))).toEqual(new Set([DAY]));
    expect(tableToRests(store.getTable(TABLES.rests))).toHaveLength(2);
    setBodyRest(store, DAY, false, ['h1', 'h2']);
    expect(tableToRestDays(store.getTable(TABLES.restDays)).size).toBe(0);
    expect(tableToRests(store.getTable(TABLES.rests))).toHaveLength(0);
  });

  it('merges moves from two phones', () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    addMove(a, DAY, 'mobility', 10, 1);
    addMove(b, DAY, 'endurance', 30, 2);
    a.merge(b);
    expect(tableToMoves(a.getTable(TABLES.moves)).map((m) => m.kind)).toEqual(['mobility', 'endurance']);
  });
});
