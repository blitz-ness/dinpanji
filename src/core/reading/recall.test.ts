import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import type { Highlight } from './reading';
import { answerRecall, dueRecalls, MAX_RECALLS, RECALL_DAYS, recallDay, recallHint } from './recall';

const line = (id: string, extra: Partial<Highlight> = {}): Highlight => ({
  id,
  bookId: 'b1',
  day: '2026-12-01',
  text: 'Depth is rare',
  note: '',
  areaId: '',
  ...extra,
});

describe('highlights that come back', () => {
  it('asks two days after a line was kept, not before', () => {
    expect(dueRecalls([line('a')], '2026-12-02')).toEqual([]);
    expect(dueRecalls([line('a')], '2026-12-03').map((h) => h.id)).toEqual(['a']);
  });

  it('waits longer each time it is remembered, and starts again when it is not', () => {
    let h = line('a');
    const waits: number[] = [];
    for (let i = 0; i < RECALL_DAYS.length + 1; i += 1) {
      const today = recallDay(h);
      const { days, ...next } = answerRecall(h, true, today);
      waits.push(days);
      h = { ...h, ...next };
      expect(recallDay(h)).toBe(addDays(today, days));
    }
    expect(waits).toEqual([7, 21, 60, 150, 150, 150]);
    expect(answerRecall(h, false, '2027-12-01')).toEqual({ seenOn: '2027-12-01', step: 0, days: 2 });
  });

  it('asks about few a day, counting those already answered', () => {
    const many = Array.from({ length: 9 }, (_, i) => line(`h${i}`));
    expect(dueRecalls(many, '2026-12-10')).toHaveLength(MAX_RECALLS);
    const answered = many.map((h, i) => (i < 2 ? { ...h, seenOn: '2026-12-10', step: 1 } : h));
    expect(dueRecalls(answered, '2026-12-10')).toHaveLength(MAX_RECALLS - 2);
    const over = many.map((h, i) => (i < 5 ? { ...h, seenOn: '2026-12-10', step: 1 } : h));
    expect(dueRecalls(over, '2026-12-10')).toEqual([]);
  });

  it('puts the longest waiting first and mixes the books', () => {
    const list = [
      line('a', { day: '2026-11-01' }),
      line('b', { day: '2026-11-02' }),
      line('c', { day: '2026-11-03', bookId: 'b2' }),
      line('d', { day: '2026-11-04' }),
    ];
    expect(dueRecalls(list, '2026-12-10').map((h) => h.id)).toEqual(['a', 'c', 'b']);
  });

  it('gives the first words away, unless there are too few', () => {
    expect(recallHint('The ability to perform deep work is rare and valuable')).toBe('The ability to …');
    expect(recallHint('গভীর মনোযোগ দিন দিন দুর্লভ হয়ে যাচ্ছে')).toBe('গভীর মনোযোগ …');
    expect(recallHint('Depth is rare')).toBe('');
  });
});
