import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { normaliseHabit } from '@/core/habits/habit';
import type { ImportPlan } from '@/core/import';

import { createHabit } from './actions';
import { importPlan } from './importData';
import {
  TABLES,
  VALUES,
  tableToAims,
  tableToAreas,
  tableToCheckIns,
  tableToHabitAreas,
  tableToHabits,
  tableToHighlights,
  tableToRests,
  tableToReviews,
  tableToSessions,
} from './rows';

const TODAY = '2026-12-12';

function planOf(overrides: Partial<ImportPlan> = {}): ImportPlan {
  return {
    source: 'csv',
    habits: [
      { name: 'read', kind: 'check', target: 1, unit: '', archived: false },
      { name: 'Water', kind: 'count', target: 8, unit: 'glasses', archived: false, details: { emoji: '💧', cue: 'after waking' } },
    ],
    days: [
      { habit: 'read', day: '2026-11-01', amount: 1, tiny: false },
      { habit: 'read', day: TODAY, amount: 1, tiny: false },
      { habit: 'Water', day: '2026-12-10', amount: 6, tiny: false },
      { habit: 'Water', day: '2026-12-13', amount: 8, tiny: false },
    ],
    rests: [{ habit: 'Water', day: '2026-12-11' }],
    reviews: [{ weekStart: '2026-12-06', day: TODAY, oneThing: 'Drink more', note: '' }],
    focus: [
      { habit: 'Water', day: '2026-12-10', start: 1000, minutes: 25, device: 'old' },
      { habit: '', day: '2026-12-13', start: 2000, minutes: 25, device: 'old' },
    ],
    urges: [
      { habit: 'read', day: '2026-12-11', at: 3000, device: 'old', slipped: true, trigger: 'boredom' },
      { habit: 'read', day: '2026-12-14', at: 4000, device: 'old', slipped: false, trigger: '' },
      { habit: 'nobody', day: '2026-12-11', at: 5000, device: 'old', slipped: false, trigger: '' },
    ],
    dailies: [
      { day: '2026-12-12', text: 'Call the bank', frog: true, doneAt: 9000 },
      { day: '2026-12-14', text: 'Too early', frog: false, doneAt: 0 },
    ],
    dayLogs: [
      { day: '2026-12-11', mood: 4, energy: 3, sleep: 450, word: 'calm' },
      { day: '2026-12-14', mood: 2, energy: 2, sleep: 0, word: '' },
    ],
    lifeAreas: [
      { id: 'f1', name: 'Health', emoji: '💪', order: 0 },
      { id: 'f2', name: 'Mind', emoji: '📚', order: 1 },
    ],
    aims: [{ period: '2026-Q4', text: 'Read 5 books', areaId: 'f2', doneAt: 0 }],
    habitAreas: [
      { habit: 'read', areaId: 'f2' },
      { habit: 'Water', areaId: 'f1' },
      { habit: 'nobody', areaId: 'f1' },
    ],
    planItems: [{ id: 'p1', text: 'Book the hall', day: '', start: -1, minutes: 30, deep: false, doneAt: 0, areaId: 'f2', createdAt: 7 }],
    moves: [{ id: 'm1', day: '2026-12-11', kind: 'strength', minutes: 20, at: 3 }],
    bodyRests: ['2026-12-10'],
    attention: [{ day: '2026-12-11', phoneLimit: 60, kept: 1, offlineStart: -1, offlineMinutes: 60 }],
    distractions: [],
    reflections: [{ day: '2026-12-11', prompt: 2, text: 'Calm' }],
    undone: [{ id: 'u1', text: 'Learn the violin', at: 2 }],
    birthYear: 1990,
    vo2Goal: 45,
    moneyMonths: [{ month: '2026-11', well: 'A course', regret: '', change: 'Cook more' }],
    books: [
      { id: 'b1', title: 'Deep Work', author: 'Cal Newport', status: 'reading', startedOn: '2026-12-01', finishedOn: '', createdAt: 4 },
    ],
    highlights: [
      { id: 'k1', bookId: 'b1', day: '2026-12-11', text: 'Depth is rare', note: '', areaId: 'f2' },
      { id: 'k2', bookId: 'nobook', day: '2026-12-11', text: 'Lost', note: '', areaId: '' },
    ],
    readDays: [
      { bookId: 'b1', day: '2026-12-11', minutes: 25 },
      { bookId: 'b1', day: '2026-12-14' },
      { bookId: 'none', day: '2026-12-11', minutes: 10 },
      { bookId: 'nobook', day: '2026-12-11' },
    ],
    pauses: [{ id: 'z1', from: '2026-11-20', to: '2026-11-24', reason: 'travel', note: '' }],
    people: [{ id: 'pp1', name: 'Rahim', every: 14, close: true, note: '', since: '2026-11-01' }],
    contacts: [
      { id: 'c1', personId: 'pp1', day: '2026-12-02', kind: 'met' },
      { id: 'c2', personId: 'nobody', day: '2026-12-02', kind: 'met' },
      { id: 'c3', personId: 'pp1', day: '2026-12-20', kind: 'met' },
    ],
    notes: [
      { id: 'n1', kind: 'win', day: '2026-12-02', text: 'Ran 5 km', tag: '', done: false },
      { id: 'n2', kind: 'win', day: '2026-12-20', text: 'Later', tag: '', done: false },
    ],
    resets: [{ id: 'r1', from: '2026-12-01', days: 7, stimuli: ['social'], barrier: '', stopped: '' }],
    skippedRows: 0,
    ...overrides,
  };
}

describe('saving an import', () => {
  it('adds new habits, joins ones with the same name, and keeps days you already have', () => {
    const store = createMergeableStore('a');
    const { id: _id, order: _order, ...read } = normaliseHabit('x', { name: 'Read', startDay: '2026-12-01' }, TODAY);
    const readId = createHabit(store, read);
    store.setRow(TABLES.checkIns, `${readId}|${TODAY}|other`, {
      habitId: readId,
      day: TODAY,
      device: 'other',
      amount: 1,
      tiny: false,
      at: 1,
    });

    const result = importPlan(store, planOf(), 'dev', 5, TODAY);
    expect(result).toEqual({
      habitsAdded: 1,
      habitsMatched: 1,
      daysAdded: 2,
      daysSkipped: 2,
      restsAdded: 1,
      reviewsAdded: 1,
      focusAdded: 1,
      urgesAdded: 1,
      dailiesAdded: 1,
      dayLogsAdded: 1,
      areasAdded: 2,
      aimsAdded: 1,
      planItemsAdded: 1,
      movesAdded: 1,
      mindAdded: 3,
      booksAdded: 3,
      peopleAdded: 3,
      notesAdded: 2,
    });

    const habits = tableToHabits(store.getTable(TABLES.habits), TODAY);
    expect(habits.map((h) => [h.name, h.startDay, h.order])).toEqual([
      ['Read', '2026-11-01', 0],
      ['Water', '2026-12-10', 1],
    ]);
    expect(habits[1]).toMatchObject({ kind: 'count', target: 8, unit: 'glasses', emoji: '💧', cue: 'after waking' });
    const checkIns = tableToCheckIns(store.getTable(TABLES.checkIns));
    expect(checkIns.map((c) => `${c.day} ${c.device} ${c.amount}`).sort()).toEqual([
      '2026-11-01 dev 1',
      '2026-12-10 dev 6',
      `${TODAY} other 1`,
    ]);
    expect(tableToRests(store.getTable(TABLES.rests))).toHaveLength(1);
    expect(tableToReviews(store.getTable(TABLES.reviews))).toHaveLength(1);
    const sessions = tableToSessions(store.getTable(TABLES.focus));
    expect(sessions).toEqual([{ id: 'old|1000', habitId: habits[1]?.id, day: '2026-12-10', start: 1000, minutes: 25, device: 'old' }]);
    const areas = tableToAreas(store.getTable(TABLES.areas));
    expect(areas.map((a) => a.name)).toEqual(['Health', 'Mind']);
    const links = tableToHabitAreas(store.getTable(TABLES.habitAreas));
    expect(links.get(readId)).toBe(areas[1]?.id);
    expect(links.get(habits[1]?.id ?? '')).toBe(areas[0]?.id);
    expect(tableToAims(store.getTable(TABLES.aims))[0]).toMatchObject({ period: '2026-Q4', areaId: areas[1]?.id });
    expect(tableToHighlights(store.getTable(TABLES.highlights))).toEqual([
      { id: 'k1', bookId: 'b1', day: '2026-12-11', text: 'Depth is rare', note: '', areaId: areas[1]?.id },
    ]);
    expect(store.getTable(TABLES.readDays)).toEqual({
      'b1|2026-12-11': { bookId: 'b1', day: '2026-12-11', minutes: 25 },
      'none|2026-12-11': { bookId: 'none', day: '2026-12-11', minutes: 10 },
    });
  });

  it('fills in the VO2 max goal, but keeps the one you have', () => {
    const empty = createMergeableStore('a');
    importPlan(empty, planOf(), 'dev', 5, TODAY);
    expect(empty.getValue(VALUES.vo2Goal)).toBe(45);
    const mine = createMergeableStore('b');
    mine.setValue(VALUES.vo2Goal, 50);
    importPlan(mine, planOf(), 'dev', 5, TODAY);
    expect(mine.getValue(VALUES.vo2Goal)).toBe(50);
  });

  it('changes nothing the second time the same file is imported', () => {
    const store = createMergeableStore('a');
    importPlan(store, planOf(), 'dev', 5, TODAY);
    const before = store.getContent();
    const again = importPlan(store, planOf(), 'dev', 6, TODAY);
    expect(again).toMatchObject({
      habitsAdded: 0,
      habitsMatched: 2,
      daysAdded: 0,
      restsAdded: 0,
      reviewsAdded: 0,
      focusAdded: 0,
      urgesAdded: 0,
      dailiesAdded: 0,
      dayLogsAdded: 0,
      areasAdded: 0,
      aimsAdded: 0,
      planItemsAdded: 0,
      movesAdded: 0,
      mindAdded: 0,
      booksAdded: 0,
      peopleAdded: 0,
      notesAdded: 0,
    });
    expect(store.getContent()).toEqual(before);
  });

  it('puts a habit where you say, not where its name says', () => {
    const store = createMergeableStore('a');
    const add = (name: string, extra = {}) => {
      const { id: _id, order: _order, ...habit } = normaliseHabit('x', { name, startDay: '2026-12-01', ...extra }, TODAY);
      return createHabit(store, habit);
    };
    const readId = add('Read');
    const drinkId = add('Drink', { kind: 'count', target: 2000, unit: 'ml' });
    const targets = new Map([
      ['read', ''],
      ['water', drinkId],
    ]);
    const result = importPlan(store, planOf(), 'dev', 5, TODAY, targets);
    expect(result).toMatchObject({ habitsAdded: 1, habitsMatched: 1, daysAdded: 3 });
    const habits = tableToHabits(store.getTable(TABLES.habits), TODAY);
    expect(habits.map((h) => h.name)).toEqual(['Read', 'Drink', 'read']);
    const checkIns = tableToCheckIns(store.getTable(TABLES.checkIns));
    expect(checkIns.filter((c) => c.habitId === readId)).toEqual([]);
    // 6 of 8 glasses is three quarters of the day's 2,000 ml.
    expect(checkIns.filter((c) => c.habitId === drinkId).map((c) => c.amount)).toEqual([1500]);
    expect(tableToRests(store.getTable(TABLES.rests))[0]?.habitId).toBe(drinkId);
  });

  it('makes a new habit when the one you picked is gone by the time you import', () => {
    const store = createMergeableStore('a');
    expect(importPlan(store, planOf(), 'dev', 5, TODAY, new Map([['read', 'deleted']]))).toMatchObject({ habitsAdded: 2 });
  });

  it('joins two imported habits into one, starting from the earliest day and adding each day once', () => {
    const store = createMergeableStore('a');
    const { id: _id, order: _order, ...mine } = normaliseHabit('x', { name: 'Books', startDay: '2026-12-01' }, TODAY);
    const id = createHabit(store, mine);
    const check = { kind: 'check', target: 1, unit: '', archived: false } as const;
    const plan = planOf({
      habits: [
        { name: 'Old', ...check },
        { name: 'New', ...check },
      ],
      days: [
        { habit: 'Old', day: '2026-10-01', amount: 1, tiny: false },
        { habit: 'New', day: '2026-11-01', amount: 1, tiny: false },
        { habit: 'Old', day: '2026-12-02', amount: 1, tiny: false },
        { habit: 'New', day: '2026-12-02', amount: 1, tiny: false },
      ],
      rests: [],
    });
    const targets = new Map([
      ['old', id],
      ['new', id],
    ]);
    expect(importPlan(store, plan, 'dev', 5, TODAY, targets)).toMatchObject({ habitsAdded: 0, daysAdded: 3, daysSkipped: 1 });
    expect(tableToHabits(store.getTable(TABLES.habits), TODAY)[0]?.startDay).toBe('2026-10-01');
  });

  it('keeps the link to a replacement habit, and drops it when that habit was left out', () => {
    const check = { target: 1, unit: '', archived: false } as const;
    const quit = { name: 'Scrolling', kind: 'avoid', ...check, details: { insteadId: 'Walk' } } as const;
    const both = createMergeableStore('a');
    importPlan(both, planOf({ habits: [quit, { name: 'Walk', kind: 'check', ...check }] }), 'dev', 5, TODAY);
    const habits = tableToHabits(both.getTable(TABLES.habits), TODAY);
    expect(habits[0]?.insteadId).toBe(habits[1]?.id);
    const alone = createMergeableStore('b');
    importPlan(alone, planOf({ habits: [quit] }), 'dev', 5, TODAY);
    expect(tableToHabits(alone.getTable(TABLES.habits), TODAY)[0]?.insteadId).toBeUndefined();
  });
});
