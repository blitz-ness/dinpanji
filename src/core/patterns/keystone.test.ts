import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { normaliseHabit } from '../habits/habit';
import { buildLogs } from '../habits/log';
import type { CheckIn } from '../habits/types';
import { findKeystone } from './keystone';

const TODAY = '2026-12-17';
const START = addDays(TODAY, -60);
const habit = (id: string, more = {}) => normaliseHabit(id, { name: id, startDay: START, ...more }, TODAY);
const done = (habitId: string, back: number): CheckIn => ({
  habitId,
  day: addDays(TODAY, -back),
  device: 'd',
  amount: 1,
  tiny: false,
  at: 1,
});
const days = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Walks every other day, and on those days reading or water follows in turn. */
const follows = days(40).flatMap((i) => (i % 2 ? [] : [done('walk', i), done(i % 4 ? 'water' : 'read', i)]));

describe('the keystone habit', () => {
  it('names the habit whose days go with more of the others', () => {
    const found = findKeystone([habit('read'), habit('walk'), habit('water')], buildLogs(follows, []), TODAY);
    expect(found).toMatchObject({ habit: { id: 'walk' }, withShare: 0.5, withoutShare: 0 });
  });

  it('says nothing with one habit, too few days, or no difference', () => {
    expect(findKeystone([habit('walk')], buildLogs(follows, []), TODAY)).toBeNull();
    const few = follows.filter((c) => c.day >= addDays(TODAY, -8));
    const young = ['walk', 'read', 'water'].map((id) => habit(id, { startDay: addDays(TODAY, -8) }));
    expect(findKeystone(young, buildLogs(few, []), TODAY)).toBeNull();
    const apart = days(40).flatMap((i) => [...(i % 2 ? [done('walk', i)] : []), ...(i % 4 < 2 ? [done('read', i)] : [])]);
    expect(findKeystone([habit('walk'), habit('read')], buildLogs(apart, []), TODAY)).toBeNull();
  });

  it('never names a habit to break or an archived one, and skips rest days', () => {
    const habits = [habit('walk', { kind: 'avoid' }), habit('read', { kind: 'avoid' }), habit('water', { archived: true })];
    expect(findKeystone(habits, buildLogs(follows, []), TODAY)).toBeNull();
    const rests = days(60).map((i) => ({ habitId: 'walk', day: addDays(TODAY, -i) }));
    expect(findKeystone([habit('walk'), habit('read')], buildLogs(follows, rests), TODAY)).toBeNull();
  });
});
