import { createMergeableStore } from 'tinybase';
import { describe, expect, it } from 'vitest';

import { NO_BOOK, readMinutes } from '@/core/reading/reading';

import {
  addBook,
  addHighlight,
  setHighlightAim,
  clearReading,
  logReading,
  markRecalled,
  removeBook,
  setBookStatus,
  setMoneyMonth,
  setReadDay,
  setReadLevel,
} from './actions';
import { addPlayed, setOneLine, setWeekDate, toggleNoteDone } from './notes';
import {
  bookToRow,
  highlightToRow,
  TABLES,
  tableToBooks,
  tableToHighlights,
  tableToMoneyMonths,
  tableToNotes,
  tableToReadDays,
} from './rows';

const DAY = '2026-12-13';

describe('money and reading', () => {
  it('keeps a month look back, merges answers from two devices and forgets an empty one', () => {
    const a = createMergeableStore('a');
    const b = createMergeableStore('b');
    setMoneyMonth(a, '2026-11', 'A course', '', '');
    b.merge(a);
    setMoneyMonth(b, '2026-11', 'A course', 'Takeaway', 'Cook more');
    a.merge(b);
    expect(tableToMoneyMonths(a.getTable(TABLES.moneyMonths))).toEqual([
      { month: '2026-11', well: 'A course', regret: 'Takeaway', change: 'Cook more' },
    ]);
    setMoneyMonth(a, '2026-11', ' ', '', '');
    setMoneyMonth(a, 'nope', 'x', '', '');
    expect(a.getTable(TABLES.moneyMonths)).toEqual({});
  });

  it('moves books between shelves, dating the start and the finish', () => {
    const store = createMergeableStore('a');
    expect(addBook(store, '  ', '', 'reading', DAY, 1)).toBeNull();
    const id = addBook(store, 'Atomic Habits', 'James Clear', 'later', DAY, 1) ?? '';
    expect(tableToBooks(store.getTable(TABLES.books))[0]).toMatchObject({ status: 'later', startedOn: '', finishedOn: '' });
    setBookStatus(store, id, 'reading', '2026-12-14');
    setBookStatus(store, id, 'done', '2026-12-20');
    expect(tableToBooks(store.getTable(TABLES.books))[0]).toMatchObject({
      status: 'done',
      startedOn: '2026-12-14',
      finishedOn: '2026-12-20',
    });
    setBookStatus(store, id, 'reading', '2026-12-21');
    expect(tableToBooks(store.getTable(TABLES.books))[0]).toMatchObject({ startedOn: '2026-12-14', finishedOn: '' });
  });

  it('marks a reading day with a highlight and removes a book with what belongs to it', () => {
    const store = createMergeableStore('a');
    const id = addBook(store, 'Deep Work', '', 'reading', DAY, 1) ?? '';
    const other = addBook(store, 'Essentialism', '', 'reading', DAY, 2) ?? '';
    expect(addHighlight(store, id, DAY, ' ', ' ', '')).toBeNull();
    addHighlight(store, id, DAY, 'Depth is rare', 'Block mornings', 'f1');
    setReadDay(store, other, DAY, true);
    setReadDay(store, other, '2026-12-12', true);
    setReadDay(store, other, '2026-12-12', false);
    const days = tableToReadDays(store.getTable(TABLES.readDays));
    expect(days).toHaveLength(2);
    expect(days).toEqual(
      expect.arrayContaining([
        { bookId: id, day: DAY },
        { bookId: other, day: DAY },
      ]),
    );
    removeBook(store, id);
    expect(tableToHighlights(store.getTable(TABLES.highlights))).toEqual([]);
    expect(tableToReadDays(store.getTable(TABLES.readDays))).toEqual([{ bookId: other, day: DAY }]);
  });

  it('adds up minutes with or without a book, and a highlight leaves them alone', () => {
    const store = createMergeableStore('a');
    const id = addBook(store, 'Deep Work', '', 'reading', DAY, 1) ?? '';
    logReading(store, id, DAY, 20);
    logReading(store, id, DAY, 15);
    logReading(store, NO_BOOK, DAY, 10);
    logReading(store, NO_BOOK, '2026-12-12', 5);
    addHighlight(store, id, DAY, 'Depth is rare', '', '');
    const days = tableToReadDays(store.getTable(TABLES.readDays));
    expect(days).toContainEqual({ bookId: id, day: DAY, minutes: 35 });
    expect(readMinutes(days, DAY, DAY)).toBe(45);
    expect(readMinutes(days, '2026-12-07', DAY)).toBe(50);
    clearReading(store, DAY);
    expect(tableToReadDays(store.getTable(TABLES.readDays))).toEqual([{ bookId: NO_BOOK, day: '2026-12-12', minutes: 5 }]);
  });

  it('ties a highlight to an aim and unties it', () => {
    const store = createMergeableStore('a');
    const book = addBook(store, 'Deep Work', '', 'reading', DAY, 1)!;
    const id = addHighlight(store, book, DAY, 'Depth is rare', '', '')!;
    setHighlightAim(store, id, '2026-Q4');
    const [line] = tableToHighlights(store.getTable(TABLES.highlights));
    expect(line!.aim).toBe('2026-Q4');
    expect(tableToHighlights({ [id]: highlightToRow(line!) })).toEqual([line]);
    setHighlightAim(store, id, '');
    expect(tableToHighlights(store.getTable(TABLES.highlights))[0]!.aim).toBeUndefined();
    setHighlightAim(store, 'gone', '2026-Q4');
    expect(store.hasRow(TABLES.highlights, 'gone')).toBe(false);
  });

  it('keeps when a highlight was last asked about, and what is enough', () => {
    const store = createMergeableStore('a');
    const book = addBook(store, 'Deep Work', '', 'reading', '2026-12-01', 1)!;
    const id = addHighlight(store, book, '2026-12-01', 'Depth is rare', '', '')!;
    markRecalled(store, id, '2026-12-03', 1);
    markRecalled(store, 'gone', '2026-12-03', 1);
    const [line, ...rest] = tableToHighlights(store.getTable(TABLES.highlights));
    expect(line).toMatchObject({ id, text: 'Depth is rare', seenOn: '2026-12-03', step: 1 });
    expect(rest).toEqual([]);
    expect(tableToHighlights({ [id]: highlightToRow(line!) })).toEqual([line]);

    setOneLine(store, 'enough', ' A roof, good food ', '2026-12-01');
    setOneLine(store, 'enough', 'A roof and time', '2026-12-02');
    expect(tableToNotes(store.getTable(TABLES.notes)).map((n) => [n.id, n.text])).toEqual([['enough', 'A roof and time']]);
    setOneLine(store, 'enough', ' ', '2026-12-03');
    expect(tableToNotes(store.getTable(TABLES.notes))).toEqual([]);
    setOneLine(store, 'later', ' Dance at a wedding ', DAY);
    expect(tableToNotes(store.getTable(TABLES.notes)).find((n) => n.kind === 'later')?.text).toBe('Dance at a wedding');
    setOneLine(store, 'later', ' ', DAY);
    expect(store.hasRow(TABLES.notes, 'later')).toBe(false);
  });

  it('keeps how closely to read a book', () => {
    const store = createMergeableStore('a');
    const id = addBook(store, 'Deep Work', '', 'reading', DAY, 1)!;
    const book = () => tableToBooks(store.getTable(TABLES.books))[0]!;
    setReadLevel(store, id, 'study');
    setReadLevel(store, 'gone', 'skim');
    expect(book().level).toBe('study');
    expect(tableToBooks({ [id]: bookToRow(book()) })).toEqual([book()]);
    setReadLevel(store, id, 'study');
    expect(book()).not.toHaveProperty('level');
    store.setCell(TABLES.books, id, 'level', 'nonsense');
    expect(book()).not.toHaveProperty('level');
  });

  it('plans one outing a week and adds up the play of a day', () => {
    const store = createMergeableStore('a');
    const notes = () => tableToNotes(store.getTable(TABLES.notes));
    setWeekDate(store, 'Museum', '2026-12-14', 6);
    toggleNoteDone(store, 'date-2026-12-12');
    setWeekDate(store, 'River walk', '2026-12-16', 6);
    expect(notes()).toMatchObject([{ id: 'date-2026-12-12', text: 'River walk', done: true }]);
    setWeekDate(store, '', '2026-12-16', 6);
    expect(notes()).toEqual([]);

    addPlayed(store, '2026-12-14', 60);
    addPlayed(store, '2026-12-14', 45);
    addPlayed(store, '2026-12-14', -5);
    expect(notes()).toMatchObject([{ id: 'played-2026-12-14', tag: '105' }]);
    addPlayed(store, '2026-12-14', 590);
    expect(notes()[0]!.tag).toBe('600');
    addPlayed(store, '2026-12-14', 0);
    expect(notes()).toEqual([]);
  });
});
