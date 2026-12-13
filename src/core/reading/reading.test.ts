import { describe, expect, it } from 'vitest';

import { finishedIn, normaliseBook, normaliseHighlight, normaliseReadDay, readingDays, shelves, type Book } from './reading';

const book = (id: string, status: Book['status'], createdAt: number, finishedOn = ''): Book => ({
  id,
  title: id,
  author: '',
  status,
  startedOn: '',
  finishedOn,
  createdAt,
});

describe('reading log', () => {
  it('reads books, highlights and days', () => {
    expect(normaliseBook('b', { title: '  Deep  Work ', author: 'Cal Newport', status: 'x', createdAt: 2 })).toEqual({
      id: 'b',
      title: 'Deep Work',
      author: 'Cal Newport',
      status: 'reading',
      startedOn: '',
      finishedOn: '',
      createdAt: 2,
    });
    expect(normaliseBook('b', { title: ' ' })).toBeNull();
    expect(normaliseHighlight('h', { bookId: 'b', day: '2026-12-13', text: 'Clarity about what matters', areaId: 'a' })).toMatchObject({
      text: 'Clarity about what matters',
      note: '',
      areaId: 'a',
    });
    expect(normaliseHighlight('h', { bookId: 'b', day: '2026-12-13', text: '', note: '' })).toBeNull();
    expect(normaliseReadDay({ bookId: 'b', day: 'nope' })).toBeNull();
  });

  it('sorts shelves and counts', () => {
    const list = [book('a', 'reading', 1), book('b', 'reading', 3), book('c', 'done', 2, '2026-03-01'), book('d', 'done', 4, '2026-11-01')];
    const s = shelves(list);
    expect(s.reading.map((b) => b.id)).toEqual(['b', 'a']);
    expect(s.done.map((b) => b.id)).toEqual(['d', 'c']);
    expect(finishedIn(list, '2026')).toBe(2);
    expect(
      readingDays(
        [
          { bookId: 'a', day: '2026-12-12' },
          { bookId: 'b', day: '2026-12-12' },
          { bookId: 'a', day: '2026-12-20' },
        ],
        '2026-12-13',
      ).size,
    ).toBe(1);
  });
});
