import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { buildLogs, logFor } from '../habits/log';
import { strength } from '../habits/strength';
import { TODAY, everyDay, habit } from '../test/fixtures';
import {
  askToCheckBack,
  currentOrNext,
  endingFor,
  lastDayOf,
  MAX_PAUSE_DAYS,
  normalisePause,
  overlaps,
  pausedDays,
  pauseOn,
  pauseRests,
  type Pause,
} from './pause';

const p = (from: string, to = '', id = 'p'): Pause => ({ id, from, to, reason: 'ill', note: '' });

describe('normalisePause', () => {
  it('keeps a valid row and cleans the rest', () => {
    expect(normalisePause('a', { from: '2026-12-01', to: '2026-12-05', reason: 'travel', note: '  away  ' })).toEqual({
      id: 'a',
      from: '2026-12-01',
      to: '2026-12-05',
      reason: 'travel',
      note: 'away',
    });
  });
  it('drops a row without a start, and an end before the start becomes open', () => {
    expect(normalisePause('a', { to: '2026-12-05' })).toBeNull();
    expect(normalisePause('a', { from: '2026-12-05', to: '2026-12-01', reason: 'x' })).toMatchObject({ to: '', reason: 'other' });
  });
});

describe('seasons', () => {
  it('caps an open season', () => {
    expect(lastDayOf(p('2026-01-01'))).toBe('2026-03-31');
    expect(pausedDays([p('2026-01-01')], '2026-12-31').size).toBe(MAX_PAUSE_DAYS);
  });
  it('counts only days up to today', () => {
    expect([...pausedDays([p('2026-12-10', '2026-12-20')], '2026-12-12')]).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
  });
  it('finds the season on a day and the next one', () => {
    const list = [p('2026-12-01', '2026-12-03', 'a'), p('2026-12-20', '', 'b')];
    expect(pauseOn(list, '2026-12-02')?.id).toBe('a');
    expect(pauseOn(list, '2026-12-04')).toBeNull();
    expect(currentOrNext(list, '2026-12-04')?.id).toBe('b');
    expect(currentOrNext(list, '2027-12-04')).toBeNull();
  });
  it('ends at yesterday, or goes if it had not begun', () => {
    expect(endingFor(p('2026-12-01'), '2026-12-05')).toEqual({ remove: false, to: '2026-12-04' });
    expect(endingFor(p('2026-12-05'), '2026-12-05')).toEqual({ remove: true });
    expect(endingFor(p('2026-12-08'), '2026-12-05')).toEqual({ remove: true });
  });
  it('asks to check back only on a long open season', () => {
    expect(askToCheckBack(p('2026-12-01'), '2026-12-14')).toBe(false);
    expect(askToCheckBack(p('2026-12-01'), '2026-12-15')).toBe(true);
    expect(askToCheckBack(p('2026-12-01', '2026-12-30'), '2026-12-20')).toBe(false);
  });
  it('sees overlaps', () => {
    const list = [p('2026-12-10', '2026-12-12')];
    expect(overlaps(list, '2026-12-12', '2026-12-14')).toBe(true);
    expect(overlaps(list, '2026-12-13', '')).toBe(false);
    expect(overlaps(list, '2026-12-01', '')).toBe(true);
  });
});

describe('a season keeps habit strength', () => {
  it('holds still through the paused days instead of falling', () => {
    const h = habit({ startDay: addDays(TODAY, -40) });
    const done = everyDay(h.startDay, addDays(TODAY, -11));
    const days = pausedDays([p(addDays(TODAY, -10), TODAY)], TODAY);
    const before = strength(h, logFor(buildLogs(done, []), h.id), addDays(TODAY, -11));
    const paused = strength(h, logFor(buildLogs(done, pauseRests([h.id], days)), h.id), TODAY);
    const missed = strength(h, logFor(buildLogs(done, []), h.id), TODAY);
    expect(paused).toBeCloseTo(before, 10);
    expect(missed).toBeLessThan(before);
  });
});
