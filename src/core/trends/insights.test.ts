import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { buildLogs, logFor } from '../habits/log';
import type { CheckIn, Habit, Schedule } from '../habits/types';
import { dayMap, habitChanges, highlights, longestRun, rhythmGrid, weekdayRates } from './insights';

// A Wednesday.
const today = '2026-12-16';
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h',
  name: 'Read',
  emoji: '📚',
  identity: '',
  cue: '',
  place: '',
  tiny: '',
  reason: '',
  steps: [],
  health: '',
  timeOfDay: 'anytime',
  kind: 'check',
  target: 1,
  unit: '',
  schedule: { type: 'daily' } as Schedule,
  reminders: [],
  startDay: addDays(today, -13),
  archived: false,
  order: 0,
  ...over,
});
/** Check-ins that many days ago. */
const done = (...ago: number[]): CheckIn[] =>
  ago.map((n) => {
    const day = addDays(today, -n);
    return { habitId: 'h', day, device: 'd', amount: 1, tiny: false, at: new Date(`${day}T20:00:00`).getTime() };
  });
const logOf = (checkIns: CheckIn[], rests: number[] = []) =>
  logFor(
    buildLogs(
      checkIns,
      rests.map((n) => ({ habitId: 'h', day: addDays(today, -n) })),
    ),
    'h',
  );

describe('highlights', () => {
  it('counts full days and the best run across days off', () => {
    const days = [
      [2, 2],
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 2],
    ].map(([d, p], i) => ({ day: addDays(today, i - 4), done: d!, planned: p! }));
    expect(highlights(days)).toMatchObject({ done: 6, fullDays: 3, bestRun: 2 });
    expect(highlights([{ day: today, done: 0, planned: 3 }])).toEqual({ done: 0, fullDays: 0, bestRun: 0, bestWeekday: null });
    expect(highlights([{ day: today, done: 1, planned: 1 }]).bestWeekday).toBe(3);
  });
});

describe('when things get done', () => {
  it('sorts check-ins by part of the day and weekday', () => {
    const grid = rhythmGrid([...done(0, 7, 1), { ...done(0)[0]!, at: 0 }], addDays(today, -6), today);
    expect(grid[2]).toEqual([0, 0, 1, 1, 0, 0, 0]);
    expect(grid.flat().reduce((a, b) => a + b)).toBe(2);
  });
  it('lays the days out in weeks and leaves empty and future days blank', () => {
    const map = dayMap([{ day: today, done: 1, planned: 2 }], today, 2, 0);
    expect(map).toHaveLength(2);
    expect(map[1]![3]).toMatchObject({ day: today, value: 0.5 });
    expect(map[1]![4]!.value).toBeNull();
  });
});

describe('one habit', () => {
  it('compares with the range before only when the habit is old enough', () => {
    const logs = buildLogs(done(0, 1, 2, 3, 4, 5, 6), []);
    expect(habitChanges([habit()], logs, today, 7)[0]).toMatchObject({ rate: 1, change: 1 });
    expect(habitChanges([habit({ startDay: addDays(today, -8) })], logs, today, 7)[0]!.change).toBeNull();
  });
  it('finds the longest run over rests and an open today', () => {
    expect(longestRun(habit(), logOf(done(1, 2, 4, 5, 9), [3]), today)).toBe(4);
    expect(longestRun(habit({ schedule: { type: 'perWeek', times: 3 } }), logOf(done(1)), today)).toBeNull();
    expect(longestRun(habit({ startDay: addDays(today, 1) }), logOf([]), today)).toBeNull();
  });
  it('gives a rate for each weekday it was planned on', () => {
    const rates = weekdayRates(habit({ schedule: { type: 'weekdays', days: [1, 3] } }), logOf(done(2)), today, 2);
    // Mondays: the 14th done, the 7th not. Wednesdays: the 9th not done, today still open.
    expect(rates).toEqual([null, 0.5, null, 0, null, null, null]);
  });
});
