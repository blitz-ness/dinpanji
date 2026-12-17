import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { ikigaiOf, valuesOf } from '@/core/notes/notes';

import { setSessionCraft, setSessionFlow } from './actions';
import {
  addEnergy,
  addFriction,
  addWorry,
  setChallenge,
  setCraving,
  setIkigai,
  startReset,
  stopReset,
  toggleNoteDone,
  toggleValue,
} from './notes';
import { TABLES, tableToNotes, tableToResets, tableToSessions } from './rows';

const T = '2026-12-13';

describe('book notes in the store', () => {
  it('keeps one answer per ikigai part and removes an emptied one', () => {
    const store = createMergeableStore('a');
    setIkigai(store, 'love', 'Teaching', T);
    setIkigai(store, 'love', 'Teaching kids', T);
    setIkigai(store, 'paid', 'Code', T);
    setIkigai(store, 'paid', '  ', T);
    expect(ikigaiOf(tableToNotes(store.getTable(TABLES.notes)))).toMatchObject({ love: 'Teaching kids', paid: '' });
  });

  it('allows five values at most and toggles them', () => {
    const store = createMergeableStore('a');
    for (const k of ['honesty', 'kindness', 'courage', 'health', 'family'] as const) expect(toggleValue(store, k, T)).toBe(true);
    expect(toggleValue(store, 'learning', T)).toBe(false);
    expect(toggleValue(store, 'health', T)).toBe(true);
    expect(valuesOf(tableToNotes(store.getTable(TABLES.notes)))).toEqual(['honesty', 'kindness', 'courage', 'family']);
  });

  it('adds frictions, worries and energy, and marks them done', () => {
    const store = createMergeableStore('a');
    const id = addFriction(store, 'Charger in the wrong room', T)!;
    expect(addWorry(store, '', 'mine', T)).toBeNull();
    addWorry(store, 'Rent', 'mine', T);
    addEnergy(store, 'Walk', 'give', T);
    toggleNoteDone(store, id);
    const notes = tableToNotes(store.getTable(TABLES.notes));
    expect(notes.map((n) => [n.kind, n.tag, n.done])).toEqual(
      expect.arrayContaining([
        ['friction', '', true],
        ['worry', 'mine', false],
        ['energy', 'give', false],
      ]),
    );
  });

  it("keeps the year's challenge done when its words change", () => {
    const store = createMergeableStore('a');
    setChallenge(store, '2026', 'Climb Keokradong', T);
    toggleNoteDone(store, 'challenge-2026');
    setChallenge(store, '2026', 'Climb Keokradong with Ma', T);
    expect(tableToNotes(store.getTable(TABLES.notes))[0]).toMatchObject({ text: 'Climb Keokradong with Ma', done: true });
  });
});

describe('dopamine resets in the store', () => {
  it('starts one, refuses an overlap, logs the pull and ends early at yesterday', () => {
    const store = createMergeableStore('a');
    expect(startReset(store, '2026-12-10', 7, ['social'], '', T)).toBeNull();
    const id = startReset(store, T, 7, ['social', 'video'], ' App deleted ', T)!;
    expect(startReset(store, '2026-12-14', 1, ['sweets'], '', T)).toBeNull();
    setCraving(store, T, 4);
    setCraving(store, T, 9);
    expect(tableToNotes(store.getTable(TABLES.notes))).toEqual([
      { id: `craving-${T}`, kind: 'craving', day: T, text: '', tag: '4', done: false },
    ]);
    stopReset(store, id, '2026-12-16');
    expect(tableToResets(store.getTable(TABLES.resets))).toEqual([
      { id, from: T, days: 7, stimuli: ['social', 'video'], barrier: 'App deleted', stopped: '2026-12-15' },
    ]);
    const later = startReset(store, '2026-12-17', 1, ['news'], '', '2026-12-17')!;
    stopReset(store, later, '2026-12-17');
    expect(store.hasRow(TABLES.resets, later)).toBe(false);
  });
});

describe('flow ratings in the store', () => {
  it('sets a rating and clears it with the same number', () => {
    const store = createMergeableStore('a');
    store.setRow(TABLES.focus, 'a|1', { habitId: '', day: T, start: 1, minutes: 25, device: 'a' });
    setSessionCraft(store, 'a|1', 3);
    setSessionCraft(store, 'a|1', 4);
    expect(tableToSessions(store.getTable(TABLES.focus))[0]?.craft).toBe(3);
    setSessionCraft(store, 'a|1', 3);
    expect(tableToSessions(store.getTable(TABLES.focus))[0]?.craft).toBeUndefined();
    setSessionFlow(store, 'a|1', 4);
    expect(tableToSessions(store.getTable(TABLES.focus))[0]?.flow).toBe(4);
    setSessionFlow(store, 'a|1', 4);
    expect(tableToSessions(store.getTable(TABLES.focus))[0]?.flow).toBeUndefined();
  });
});
