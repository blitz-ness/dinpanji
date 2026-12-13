import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import type { FocusSession } from '@/core/focus/focus';
import { normaliseHabit } from '@/core/habits/habit';
import { buildLogs, logFor } from '@/core/habits/log';
import type { HabitKind } from '@/core/habits/types';

import { createHabit, deleteHabit, logFocusSession } from './actions';
import { TABLES, tableToCheckIns, tableToSessions } from './rows';

const DAY = '2026-12-13';

function habit(name: string, kind: HabitKind) {
  const { id: _id, order: _order, ...rest } = normaliseHabit('x', { name, kind, target: 30 }, DAY);
  return rest;
}

function session(habitId: string, minutes: number, start = 1000): FocusSession {
  return { id: `dev|${start}`, habitId, day: DAY, start, minutes, device: 'dev' };
}

function minutesOn(store: ReturnType<typeof createMergeableStore>, habitId: string) {
  return logFor(buildLogs(tableToCheckIns(store.getTable(TABLES.checkIns)), []), habitId).totals.get(DAY)?.amount ?? 0;
}

describe('focus sessions in the store', () => {
  it('adds the minutes to a minutes habit once, however often it is saved', () => {
    const store = createMergeableStore('dev');
    const reading = createHabit(store, habit('Reading', 'minutes'));
    logFocusSession(store, session(reading, 25), 1);
    logFocusSession(store, session(reading, 25), 2);
    expect(minutesOn(store, reading)).toBe(25);
    expect(tableToSessions(store.getTable(TABLES.focus))).toEqual([session(reading, 25)]);
  });

  it('keeps focus time on its own, and leaves other habit kinds alone', () => {
    const store = createMergeableStore('dev');
    const water = createHabit(store, habit('Water', 'count'));
    logFocusSession(store, session('', 50, 1), 1);
    logFocusSession(store, session(water, 20, 2), 1);
    expect(minutesOn(store, water)).toBe(0);
    expect(store.getRowCount(TABLES.focus)).toBe(2);
  });

  it('keeps the focus time when its habit is deleted', () => {
    const store = createMergeableStore('dev');
    const reading = createHabit(store, habit('Reading', 'minutes'));
    logFocusSession(store, session(reading, 40), 1);
    deleteHabit(store, reading);
    expect(tableToSessions(store.getTable(TABLES.focus))).toEqual([{ ...session(reading, 40), habitId: '' }]);
    expect(store.getRowCount(TABLES.checkIns)).toBe(0);
  });
});
