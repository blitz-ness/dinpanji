import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { addPerson, endPause, logContact, removePerson, startPause, updatePerson } from './actions';
import { TABLES, tableToContacts, tableToPauses, tableToPeople } from './rows';

describe('gentle seasons in the store', () => {
  it('starts a season, refuses an overlapping one and ends it at yesterday', () => {
    const store = createMergeableStore('a');
    const id = startPause(store, '2026-12-01', '', 'ill', '  flu ');
    expect(id).not.toBeNull();
    expect(startPause(store, '2026-12-03', '2026-12-05', 'travel', '')).toBeNull();
    endPause(store, id!, '2026-12-06');
    expect(tableToPauses(store.getTable(TABLES.pauses))).toEqual([
      { id, from: '2026-12-01', to: '2026-12-05', reason: 'ill', note: 'flu' },
    ]);
    expect(startPause(store, '2026-12-06', '2026-12-08', 'travel', '')).not.toBeNull();
  });

  it('drops a season ended before it began', () => {
    const store = createMergeableStore('a');
    const id = startPause(store, '2026-12-10', '2026-12-12', 'travel', '');
    endPause(store, id!, '2026-12-09');
    expect(store.getRowIds(TABLES.pauses)).toEqual([]);
  });
});

describe('people in the store', () => {
  it('adds, edits, notes contact and removes with the notes', () => {
    const store = createMergeableStore('a');
    expect(addPerson(store, '   ', 7, false, '2026-12-01')).toBeNull();
    const id = addPerson(store, ' Rahim ', 7, false, '2026-12-01')!;
    updatePerson(store, id, { close: true, every: 30, note: ' school friend ' });
    expect(tableToPeople(store.getTable(TABLES.people))).toEqual([
      { id, name: 'Rahim', every: 30, close: true, note: 'school friend', since: '2026-12-01' },
    ]);
    expect(logContact(store, 'nobody', '2026-12-02', 'met')).toBeNull();
    logContact(store, id, '2026-12-02', 'met');
    expect(tableToContacts(store.getTable(TABLES.contacts))).toHaveLength(1);
    removePerson(store, id);
    expect([store.getRowIds(TABLES.people), store.getRowIds(TABLES.contacts)]).toEqual([[], []]);
  });
});
