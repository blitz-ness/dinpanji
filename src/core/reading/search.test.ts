import { describe, expect, it } from 'vitest';

import type { Book } from './reading';
import { bookNamed, bookSearchUrl, mergeHits, ownHits, parseBookHits } from './search';

const book = (title: string, author = ''): Book => ({
  id: title,
  title,
  author,
  status: 'reading',
  startedOn: '',
  finishedOn: '',
  createdAt: 0,
});

describe('book search', () => {
  it('searches from three letters, with the last word open', () => {
    expect(bookSearchUrl('at ')).toBeNull();
    expect(bookSearchUrl('?:*"a')).toBeNull();
    expect(new URL(bookSearchUrl(' atomic  hab')!).searchParams.get('q')).toBe('atomic hab*');
    expect(new URL(bookSearchUrl('Who? (Me) & you')!).searchParams.get('q')).toBe('Who Me you*');
    expect(new URL(bookSearchUrl('হিমু')!).searchParams.get('q')).toBe('হিমু*');
  });

  it('keeps only usable, different books', () => {
    const docs = [
      { title: 'Deep Work', author_name: ['Cal Newport'] },
      { title: 'deep work', author_name: ['Cal Newport'] },
      { title: 'Deep Six' },
      { title: 5 },
      null,
      ...Array.from({ length: 9 }, (_, i) => ({ title: `Deep ${i}`, author_name: 'x' })),
    ];
    const hits = parseBookHits({ docs });
    expect(hits).toHaveLength(5);
    expect(hits.slice(0, 2)).toEqual([
      { title: 'Deep Work', author: 'Cal Newport' },
      { title: 'Deep Six', author: '' },
    ]);
    expect([null, {}, { docs: 'no' }, 'x'].map(parseBookHits)).toEqual([[], [], [], []]);
  });

  it('puts your own books first and finds them by name', () => {
    const mine = [book('Deep Work', 'Cal Newport'), book('Emma')];
    expect(ownHits(mine, 'WORK')).toEqual([{ title: 'Deep Work', author: 'Cal Newport' }]);
    expect(ownHits(mine, ' ')).toEqual([]);
    expect(
      mergeHits(ownHits(mine, 'deep'), [
        { title: 'Deep Work', author: 'Cal Newport' },
        { title: 'Deep Six', author: '' },
      ]),
    ).toEqual([
      { title: 'Deep Work', author: 'Cal Newport' },
      { title: 'Deep Six', author: '' },
    ]);
    expect(bookNamed(mine, ' emma ')?.id).toBe('Emma');
    expect(bookNamed(mine, '')).toBeUndefined();
  });
});
