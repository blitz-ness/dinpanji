import { describe, expect, it } from 'vitest';

import { habit } from '../test/fixtures';
import { applyDelta, stepFor, tapChange } from './checkin';
import { reminderSlots, slotKey } from './reminders';

describe('check-in actions', () => {
  it('toggles done-or-not habits', () => {
    const h = habit();
    expect(tapChange(h, null)).toEqual({ type: 'add', amount: 1 });
    expect(tapChange(h, { amount: 1, tiny: false, at: 0 })).toEqual({ type: 'clear' });
    expect(tapChange(h, { amount: 0, tiny: true, at: 0 })).toEqual({ type: 'clear' });
  });

  it('adds one to counted habits, even past the target', () => {
    const h = habit({ kind: 'count', target: 2 });
    expect(tapChange(h, { amount: 2, tiny: false, at: 0 })).toEqual({ type: 'add', amount: 1 });
    expect(stepFor(h)).toBe(1);
  });

  it('fills the rest of a timed habit', () => {
    const h = habit({ kind: 'minutes', target: 20 });
    expect(tapChange(h, { amount: 5, tiny: false, at: 0 })).toEqual({ type: 'add', amount: 15 });
    expect(tapChange(h, { amount: 20, tiny: false, at: 0 })).toEqual({ type: 'clear' });
    expect(stepFor(h)).toBe(5);
  });

  it('never takes a day below zero', () => {
    expect(applyDelta(3, 4, 1)).toEqual({ own: 4, takeFromOthers: 0 });
    expect(applyDelta(1, 4, -3)).toEqual({ own: 0, takeFromOthers: 2 });
    expect(applyDelta(0, 1, -5)).toEqual({ own: 0, takeFromOthers: 1 });
  });
});

describe('reminders', () => {
  it('reminds daily, or only on chosen weekdays', () => {
    expect(reminderSlots(habit({ reminders: ['07:30'] }))).toEqual([{ habitId: 'h1', hour: 7, minute: 30 }]);
    const weekdays = reminderSlots(habit({ reminders: ['20:00'], schedule: { type: 'weekdays', days: [0, 3] } }));
    expect(weekdays.map((s) => s.weekday)).toEqual([1, 4]);
    expect(slotKey(weekdays[0]!)).toBe('h1@1@20:0');
    expect(reminderSlots(habit({ reminders: ['07:30'], archived: true }))).toEqual([]);
  });
});
