import { describe, expect, it } from 'vitest';

import { pageStart, wordCount } from './pages';

describe('free writing', () => {
  it('counts words in any script', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('  one\n\ntwo  three ')).toBe(3);
    expect(wordCount('আজ সকালে বৃষ্টি হলো')).toBe(4);
  });

  it('shows the start of a page, cut between words', () => {
    expect(pageStart('short\npage')).toBe('short page');
    expect(pageStart('one two three four', 9)).toBe('one two…');
    expect(pageStart('x'.repeat(100), 10)).toBe(`${'x'.repeat(10)}…`);
  });
});
