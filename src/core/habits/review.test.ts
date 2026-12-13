import { describe, expect, it } from 'vitest';

import { TODAY, checkIn, everyDay, habit } from '../test/fixtures';
import { buildLogs } from './log';
import {
  applySuggestion,
  currentOneThing,
  lighterWeek,
  reviewDue,
  reviewWeek,
  suggestScale,
  summariseWeek,
  type WeekReview,
} from './review';

const MONDAY = 1;
// TODAY is Saturday 2026-12-12, so the last full Monday week is 30 Nov to 6 Dec.
const START = '2026-11-30';
const END = '2026-12-06';

function review(weekStart: string, oneThing = ''): WeekReview {
  return { weekStart, day: TODAY, oneThing, note: '' };
}

describe('weekly review', () => {
  it('looks back on the last full week', () => {
    expect(reviewWeek(TODAY, MONDAY)).toEqual({ start: START, end: END });
    expect(reviewWeek(TODAY, 0)).toEqual({ start: '2026-11-29', end: '2026-12-05' });
  });

  it('sorts wins, steady habits and misses, best first', () => {
    const read = habit({ id: 'r', name: 'Read' });
    const walk = habit({ id: 'w', name: 'Walk' });
    const write = habit({ id: 'x', name: 'Write' });
    const checkIns = [
      ...everyDay(START, END).map((c) => ({ ...c, habitId: 'r' })),
      ...everyDay(START, '2026-12-03').map((c) => ({ ...c, habitId: 'w' })),
      checkIn(START, 1, { habitId: 'x' }),
    ];
    const summary = summariseWeek([write, walk, read], buildLogs(checkIns, []), START, TODAY);
    expect(summary.habits.map((h) => [h.habit.id, h.verdict, h.doneDays])).toEqual([
      ['r', 'win', 7],
      ['w', 'steady', 4],
      ['x', 'miss', 1],
    ]);
    expect(summary.activeDays).toBe(7);
    expect(summary.overall).toBeCloseTo((1 + 4 / 7 + 1 / 7) / 3);
    expect(summary.weekEnd).toBe(END);
  });

  it('leaves out archived habits and ones that started later', () => {
    const summary = summariseWeek(
      [habit({ id: 'a', archived: true }), habit({ id: 'b', startDay: '2026-12-08' })],
      new Map(),
      START,
      TODAY,
    );
    expect(summary.habits).toEqual([]);
    expect(summary.overall).toBeNull();
  });

  it('offers a bigger target after a full week, a smaller one after a miss', () => {
    const water = habit({ kind: 'count', target: 8, unit: 'glasses' });
    expect(suggestScale(water, 'win', 1)).toEqual({ direction: 'up', change: 'target', target: 9 });
    expect(suggestScale(water, 'miss', 0.2)).toEqual({ direction: 'down', change: 'target', target: 6 });
    expect(suggestScale(habit({ kind: 'minutes', target: 60 }), 'win', 1)).toEqual({ direction: 'up', change: 'target', target: 66 });
    expect(suggestScale(habit({ kind: 'minutes', target: 2 }), 'miss', 0)).toEqual({ direction: 'down', change: 'target', target: 1 });
    expect(suggestScale(water, 'win', 0.9)).toBeNull();
    expect(suggestScale(water, 'steady', 0.6)).toBeNull();
  });

  it('offers more or fewer times for flexible schedules', () => {
    const gym = habit({ schedule: { type: 'perWeek', times: 3 } });
    expect(suggestScale(gym, 'win', 1)).toEqual({ direction: 'up', change: 'times', schedule: { type: 'perWeek', times: 4 } });
    expect(suggestScale(gym, 'miss', 0.3)).toEqual({ direction: 'down', change: 'times', schedule: { type: 'perWeek', times: 2 } });
    const month = habit({ schedule: { type: 'perMonth', times: 4 } });
    expect(suggestScale(month, 'win', 1)).toMatchObject({ schedule: { times: 5 } });
    expect(suggestScale(month, 'miss', 0)).toMatchObject({ schedule: { times: 3 } });
    expect(suggestScale(habit({ schedule: { type: 'perWeek', times: 7 } }), 'win', 1)).toBeNull();
    expect(suggestScale(habit({ schedule: { type: 'perMonth', times: 30 } }), 'win', 1)).toBeNull();
  });

  it('suggests the tiny version when nothing can shrink, and nothing when there is none', () => {
    expect(suggestScale(habit({ tiny: 'Read one page' }), 'miss', 0)).toEqual({ direction: 'down', change: 'tiny' });
    expect(suggestScale(habit({ tiny: '' }), 'miss', 0)).toBeNull();
    expect(suggestScale(habit({ schedule: { type: 'perWeek', times: 1 } }), 'miss', 0)).toBeNull();
    expect(suggestScale(habit(), 'win', 1)).toBeNull();
  });

  it('applies a suggestion to the habit', () => {
    const water = habit({ kind: 'count', target: 8 });
    expect(applySuggestion(water, { direction: 'up', change: 'target', target: 9 }).target).toBe(9);
    const gym = habit({ schedule: { type: 'perWeek', times: 3 } });
    expect(applySuggestion(gym, { direction: 'down', change: 'times', schedule: { type: 'perWeek', times: 2 } }).schedule).toEqual({
      type: 'perWeek',
      times: 2,
    });
    expect(applySuggestion(gym, { direction: 'down', change: 'tiny' })).toBe(gym);
  });

  it('is due once per week, only when habits were being tracked', () => {
    const read = habit();
    expect(reviewDue([read], [], TODAY, MONDAY)).toBe(START);
    expect(reviewDue([read], [review(START)], TODAY, MONDAY)).toBeNull();
    expect(reviewDue([read], [review('2026-11-23')], TODAY, MONDAY)).toBe(START);
    expect(reviewDue([habit({ startDay: '2026-12-08' })], [], TODAY, MONDAY)).toBeNull();
    expect(reviewDue([habit({ archived: true })], [], TODAY, MONDAY)).toBeNull();
    expect(reviewDue([], [], TODAY, MONDAY)).toBeNull();
  });

  it('shows the one thing picked for the week now running', () => {
    expect(currentOneThing([review(START, '  Finish the chapter ')], TODAY, MONDAY)).toBe('Finish the chapter');
    expect(currentOneThing([review(START, ' ')], TODAY, MONDAY)).toBeNull();
    expect(currentOneThing([review('2026-11-23', 'Old')], TODAY, MONDAY)).toBeNull();
  });

  it('offers a lighter week only when most of the week slipped and three or more habits ran', () => {
    const habits = ['a', 'b', 'c'].map((id) => habit({ id, name: id }));
    const slipped = [checkIn(START, 1, { habitId: 'a' }), checkIn(START, 1, { habitId: 'b' })];
    const hard = summariseWeek(habits, buildLogs(slipped, []), START, TODAY);
    expect(lighterWeek(hard)?.habit.id).toBe('c');
    expect(lighterWeek(summariseWeek(habits.slice(0, 2), buildLogs(slipped, []), START, TODAY))).toBeNull();
    const fine = everyDay(START, END).flatMap((c) => habits.map((h) => ({ ...c, habitId: h.id })));
    expect(lighterWeek(summariseWeek(habits, buildLogs(fine, []), START, TODAY))).toBeNull();
  });
});
