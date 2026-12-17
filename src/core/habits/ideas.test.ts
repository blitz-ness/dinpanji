import { expect, it } from 'vitest';

import { bestIdea } from './ideas';

it('picks what both helps and is easy, the easier one between equals, and nothing from nothing', () => {
  expect(bestIdea([])).toBeNull();
  expect(
    bestIdea([
      { name: 'Run', help: 3, ease: 1 },
      { name: 'Walk', help: 2, ease: 3 },
      { name: 'Stretch', help: 1, ease: 3 },
    ])?.name,
  ).toBe('Walk');
  expect(
    bestIdea([
      { name: 'Hard', help: 3, ease: 2 },
      { name: 'Easy', help: 2, ease: 3 },
    ])?.name,
  ).toBe('Easy');
});
