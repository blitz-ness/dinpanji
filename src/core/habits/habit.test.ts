import { describe, expect, it } from 'vitest';

import { TODAY } from '../test/fixtures';
import { isOverLimit, isReminderTime, normaliseHabit, normaliseLimit, validateDraft } from './habit';
import { normaliseSchedule } from './schedule';

describe('normaliseHabit', () => {
  it('fills defaults', () => {
    const h = normaliseHabit('x', { name: '  Read  ' }, TODAY);
    expect(h).toMatchObject({
      id: 'x',
      name: 'Read',
      emoji: '🌱',
      kind: 'check',
      target: 1,
      timeOfDay: 'anytime',
      schedule: { type: 'daily' },
      startDay: TODAY,
      archived: false,
      reminders: [],
    });
  });

  it('fixes bad values instead of failing', () => {
    const h = normaliseHabit(
      'x',
      {
        name: 'a'.repeat(200),
        kind: 'teleport',
        timeOfDay: 'midnight',
        target: -4,
        startDay: '2026-02-31',
        reminders: ['07:30', '25:00', '07:30', 'soon', '06:05'],
        order: Number.NaN,
      },
      TODAY,
    );
    expect(h.name).toHaveLength(60);
    expect(h.kind).toBe('check');
    expect(h.timeOfDay).toBe('anytime');
    expect(h.target).toBe(1);
    expect(h.startDay).toBe(TODAY);
    expect(h.reminders).toEqual(['06:05', '07:30']);
    expect(h.order).toBe(0);
  });

  it('keeps targets only for counted and timed habits', () => {
    expect(normaliseHabit('x', { name: 'Water', kind: 'count', target: 8, unit: 'glasses' }, TODAY)).toMatchObject({
      target: 8,
      unit: 'glasses',
    });
    expect(normaliseHabit('x', { name: 'Read', kind: 'minutes' }, TODAY).target).toBe(20);
    expect(normaliseHabit('x', { name: 'No sugar', kind: 'avoid', target: 9, unit: 'x' }, TODAY)).toMatchObject({
      target: 1,
      unit: '',
    });
  });
});

describe('normaliseSchedule', () => {
  it('clamps and cleans', () => {
    expect(normaliseSchedule({ type: 'weekdays', days: [5, 1, 1, 9, 'x'] })).toEqual({ type: 'weekdays', days: [1, 5] });
    expect(normaliseSchedule({ type: 'weekdays', days: [] })).toEqual({ type: 'daily' });
    expect(normaliseSchedule({ type: 'perWeek', times: 12 })).toEqual({ type: 'perWeek', times: 7 });
    expect(normaliseSchedule({ type: 'everyNDays', days: 1 })).toEqual({ type: 'everyNDays', days: 2 });
    expect(normaliseSchedule('daily')).toEqual({ type: 'daily' });
    expect(normaliseSchedule(null)).toEqual({ type: 'daily' });
  });
});

describe('validation and limits', () => {
  it('requires a name', () => {
    expect(validateDraft({ name: '   ' })).toEqual([{ field: 'name', problem: 'required' }]);
    expect(validateDraft({ name: 'Walk' })).toEqual([]);
  });

  it('checks reminder times', () => {
    expect(isReminderTime('00:00')).toBe(true);
    expect(isReminderTime('23:59')).toBe(true);
    expect(isReminderTime('24:00')).toBe(false);
    expect(isReminderTime('7:30')).toBe(false);
  });

  it('applies the gentle limit', () => {
    expect(isOverLimit(4, 5)).toBe(false);
    expect(isOverLimit(5, 5)).toBe(true);
    expect(normaliseLimit(undefined)).toBe(5);
    expect(normaliseLimit(0)).toBe(1);
    expect(normaliseLimit(500)).toBe(50);
  });
});
