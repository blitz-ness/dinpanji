import { expect, it } from 'vitest';

import { normaliseHabit } from './habit';
import { buildLogs, logFor } from './log';
import { newPact, normalisePact, pactProgress } from './pact';

const TODAY = '2026-12-17';

it('covers the chosen number of days, today included, and counts only the days kept in it', () => {
  const pact = newPact(' Rafi ', 'I buy the tea', 7, TODAY);
  expect(pact).toEqual({ friend: 'Rafi', stake: 'I buy the tea', from: TODAY, until: '2026-12-23' });
  const habit = normaliseHabit('h', { name: 'Walk' }, TODAY);
  const at = (day: string) => ({ habitId: 'h', day, device: 'd', amount: 1, tiny: false, at: 1 });
  const log = logFor(buildLogs(['2026-12-16', '2026-12-17', '2026-12-19', '2026-12-24'].map(at), []), 'h');
  expect(pactProgress(pact, habit, log, '2026-12-19')).toEqual({ kept: 2, left: 5, over: false });
  expect(pactProgress(pact, habit, log, '2026-12-23')).toMatchObject({ left: 1, over: false });
  expect(pactProgress(pact, habit, log, '2026-12-24')).toMatchObject({ kept: 2, left: 0, over: true });
});

it('drops a pact that cannot be read', () => {
  const good = { friend: 'Rafi', from: TODAY, until: TODAY, stake: '' };
  expect(normalisePact(good)).toEqual(good);
  for (const bad of [undefined, null, 'x', { ...good, friend: ' ' }, { ...good, until: '2026-12-01' }, { ...good, from: 'soon' }])
    expect(normalisePact(bad)).toBeUndefined();
  expect(normalisePact({ ...good, friend: 'x'.repeat(99), stake: 5 })).toMatchObject({ friend: 'x'.repeat(40), stake: '' });
});
