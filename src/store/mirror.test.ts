import { beforeEach, expect, it, vi } from 'vitest';

import { addMirror, readMirror, removeMirror, toggleMirror } from './mirror';

const kept = new Map<string, string>();
let full = false;
vi.mock('./local', () => ({
  getLocal: (key: string) => kept.get(key) ?? null,
  setLocal: (key: string, value: string) => !full && Boolean(kept.set(key, value)),
}));

beforeEach(() => {
  kept.clear();
  full = false;
});

it('keeps truths newest first, ticks and forgets them', () => {
  expect(addMirror('2026-12-01', '  ', 'x', 1)).toBe(false);
  expect(addMirror('2026-12-01', ' I skip the hard call ', ' Ring at 10 ', 5)).toBe(true);
  // The same moment twice still gives two lines of their own.
  expect(addMirror('2026-12-02', 'Second', '', 5)).toBe(true);
  expect(readMirror().map((l) => [l.id, l.truth, l.step])).toEqual([
    [6, 'Second', ''],
    [5, 'I skip the hard call', 'Ring at 10'],
  ]);
  toggleMirror(5);
  expect(readMirror()[1]!.done).toBe(true);
  removeMirror(6);
  expect(readMirror()).toHaveLength(1);
});

it('says so when there is no room, and survives a broken list', () => {
  full = true;
  expect(addMirror('2026-12-01', 'x', '', 1)).toBe(false);
  full = false;
  kept.set('mirror', '[null, {"id": 1}, 4]');
  expect(readMirror()).toEqual([]);
  kept.set('mirror', '{oops');
  expect(readMirror()).toEqual([]);
});
