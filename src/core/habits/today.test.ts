import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { TODAY, checkIn, habit, rest } from '../test/fixtures';
import { buildLogs } from './log';
import { buildToday } from './today';

const MONDAY = 1;

describe('Today view', () => {
  it('groups habits by time of day and counts what is done', () => {
    const habits = [
      habit({ id: 'a', name: 'Meditate', timeOfDay: 'morning' }),
      habit({ id: 'b', name: 'Read', timeOfDay: 'evening' }),
      habit({ id: 'c', name: 'Old', archived: true }),
    ];
    const view = buildToday(habits, buildLogs([checkIn(TODAY, 1, { habitId: 'a' })], []), TODAY, MONDAY, false);
    expect(view.sections.map((s) => s.timeOfDay)).toEqual(['morning', 'evening']);
    expect(view.dueCount).toBe(2);
    expect(view.doneCount).toBe(1);
  });

  it('puts each part of the day in order of the first reminder, then the ones without', () => {
    const at = (id: string, order: number, reminders: string[]) => habit({ id, name: id, order, reminders, timeOfDay: 'morning' });
    const habits = [
      at('none', 0, []),
      at('late', 1, ['09:30']),
      at('two', 2, ['21:00', '06:15']),
      at('none2', 3, []),
      at('mid', 4, ['07:00']),
    ];
    const view = buildToday([habit({ id: 'eve', timeOfDay: 'evening' }), ...habits], new Map(), TODAY, MONDAY, false);
    expect(view.sections.map((s) => s.items.map((i) => i.habit.id))).toEqual([['two', 'mid', 'late', 'none', 'none2'], ['eve']]);
  });

  it("keeps the person's own order once they have one, whatever the reminders say", () => {
    const habits = [
      habit({ id: 'early', name: 'early', order: 1, reminders: ['06:00'], timeOfDay: 'morning' }),
      habit({ id: 'none', name: 'none', order: 0, timeOfDay: 'morning' }),
    ];
    const ids = (byHand: boolean) => buildToday(habits, new Map(), TODAY, MONDAY, byHand).sections[0]!.items.map((i) => i.habit.id);
    expect([ids(false), ids(true)]).toEqual([
      ['early', 'none'],
      ['none', 'early'],
    ]);
  });

  it('moves unplanned, rested and already-met habits to later', () => {
    const habits = [
      habit({ id: 'mon', schedule: { type: 'weekdays', days: [1] } }), // today is Saturday
      habit({ id: 'rest' }),
      habit({ id: 'week', schedule: { type: 'perWeek', times: 1 } }),
    ];
    const logs = buildLogs([checkIn(addDays(TODAY, -2), 1, { habitId: 'week' })], [rest(TODAY, 'rest')]);
    const view = buildToday(habits, logs, TODAY, MONDAY, false);
    expect(view.sections).toEqual([]);
    expect(view.later.map((i) => i.habit.id).sort()).toEqual(['mon', 'rest', 'week']);
    expect(view.later.find((i) => i.habit.id === 'week')!.period).toEqual({ done: 1, needed: 1 });
  });

  it('suggests the tiny version after a missed day, but not after a rest day', () => {
    const h = habit({ tiny: 'Read one page' });
    const missed = buildToday([h], buildLogs([checkIn(addDays(TODAY, -2))], []), TODAY, MONDAY, false);
    expect(missed.sections[0]!.items[0]!.missedLast).toBe(true);

    const rested = buildToday([h], buildLogs([], [rest(addDays(TODAY, -1))]), TODAY, MONDAY, false);
    expect(rested.sections[0]!.items[0]!.missedLast).toBe(false);
  });

  it('hides habits that start in the future', () => {
    const view = buildToday([habit({ startDay: addDays(TODAY, 1) })], new Map(), TODAY, MONDAY, false);
    expect(view.dueCount).toBe(0);
    expect(view.later).toEqual([]);
  });
});
