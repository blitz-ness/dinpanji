import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pageDays, readPage, writePage } from './pages';

const kept = new Map<string, string>();
let full = false;
vi.mock('./local', () => ({
  getLocal: (key: string) => kept.get(key) ?? null,
  setLocal: (key: string, value: string) => !full && Boolean(kept.set(key, value)),
  removeLocal: (key: string) => void kept.delete(key),
}));

beforeEach(() => {
  kept.clear();
  full = false;
});

describe('free writing on this device', () => {
  it('keeps one page a day, newest first, and forgets an emptied one', () => {
    expect(writePage('2026-12-01', 'first')).toBe(true);
    expect(writePage('2026-12-03', 'third')).toBe(true);
    expect(writePage('2026-12-01', 'first, longer')).toBe(true);
    expect(pageDays()).toEqual(['2026-12-03', '2026-12-01']);
    expect(readPage('2026-12-01').text).toBe('first, longer');
    expect(writePage('2026-12-03', '  ')).toBe(true);
    expect(pageDays()).toEqual(['2026-12-01']);
    expect(readPage('2026-12-03').text).toBe('');
  });

  it('says so when the device has no room', () => {
    writePage('2026-12-01', 'first');
    full = true;
    expect(writePage('2026-12-01', 'more')).toBe(false);
    expect(readPage('2026-12-01').text).toBe('first');
  });

  it('survives a broken list', () => {
    kept.set('pages', '{oops');
    expect(pageDays()).toEqual([]);
    expect(writePage('2026-12-01', 'x')).toBe(true);
    expect(pageDays()).toEqual(['2026-12-01']);
  });
});
