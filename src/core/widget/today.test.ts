import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { buildLogs, logFor } from '../habits/log';
import { buildToday } from '../habits/today';
import { TODAY, checkIn, habit, rest } from '../test/fixtures';
import { MAX_WIDGET_ITEMS, buildWidgetProps, planTaps, readTaps, widgetChange } from './today';

const TEXT = { title: 'Today', allDone: 'All done', empty: 'No habits', stale: 'Open', digits: '' };
const more = (n: number) => `+${n} more`;

describe('Today widget', () => {
  it('shows today’s planned habits in order, without rest days or later ones', () => {
    const habits = [
      habit({ id: 'eve', name: 'Read', emoji: '📖', timeOfDay: 'evening' }),
      habit({ id: 'morn', name: 'Water', emoji: '💧', timeOfDay: 'morning', kind: 'count', target: 8, unit: 'glasses' }),
      habit({ id: 'mon', schedule: { type: 'weekdays', days: [1] } }),
      habit({ id: 'rest' }),
    ];
    const logs = buildLogs([checkIn(TODAY, 3, { habitId: 'morn' })], [rest(TODAY, 'rest')]);
    const props = buildWidgetProps(buildToday(habits, logs, TODAY, 1, false), TODAY, TEXT, more);
    expect(props.items.map((i) => i.id)).toEqual(['morn', 'eve']);
    expect(props.items[0]).toEqual({ id: 'morn', label: '💧 Water', kind: 'count', amount: 3, target: 8, done: false });
    expect(props).toMatchObject({ day: TODAY, taps: [], more: '', title: 'Today' });
  });

  it('says how many more habits did not fit', () => {
    const habits = Array.from({ length: MAX_WIDGET_ITEMS + 2 }, (_, i) => habit({ id: `h${i}`, order: i }));
    const props = buildWidgetProps(buildToday(habits, buildLogs([], []), TODAY, 1, false), TODAY, TEXT, more);
    expect(props.items).toHaveLength(MAX_WIDGET_ITEMS);
    expect(props.more).toBe('+2 more');
  });

  it('counts a tiny-version check-in as done', () => {
    const h = habit({ id: 'm', kind: 'minutes', target: 20 });
    const logs = buildLogs([checkIn(TODAY, 0, { habitId: 'm', tiny: true })], []);
    const props = buildWidgetProps(buildToday([h], logs, TODAY, 1, false), TODAY, TEXT, more);
    expect(props.items[0]).toMatchObject({ amount: 20, done: true });
  });

  it('never undoes a check-in from a tap', () => {
    const done = { amount: 1, tiny: false, at: 1 };
    expect(widgetChange(habit({ kind: 'check' }), null)).toEqual({ type: 'add', amount: 1 });
    expect(widgetChange(habit({ kind: 'check' }), done)).toBeNull();
    expect(widgetChange(habit({ kind: 'avoid' }), done)).toBeNull();
    expect(widgetChange(habit({ kind: 'count', target: 8 }), { amount: 9, tiny: false, at: 1 })).toEqual({ type: 'add', amount: 1 });
    expect(widgetChange(habit({ kind: 'minutes', target: 20 }), { amount: 5, tiny: false, at: 1 })).toEqual({ type: 'add', amount: 15 });
    expect(widgetChange(habit({ kind: 'minutes', target: 20 }), { amount: 0, tiny: true, at: 1 })).toBeNull();
  });

  it('reads only well-formed taps, oldest first', () => {
    expect(readTaps(null)).toEqual([]);
    expect(readTaps({ taps: 'x' })).toEqual([]);
    expect(
      readTaps({
        taps: [
          { id: 'b', day: TODAY, at: 20 },
          { id: 'a', day: TODAY, at: 10 },
          { id: '', day: TODAY, at: 5 },
          { id: 'c', day: 'soon', at: 5 },
          { id: 'd', day: TODAY, at: Number.NaN },
          null,
        ],
      }),
    ).toEqual([
      { id: 'a', day: TODAY, at: 10 },
      { id: 'b', day: TODAY, at: 20 },
    ]);
  });

  it('turns new taps into check-ins once, adding up taps on the same habit', () => {
    const habits = [
      habit({ id: 'water', kind: 'count', target: 8 }),
      habit({ id: 'walk', kind: 'check' }),
      habit({ id: 'old', archived: true }),
    ];
    const logs = buildLogs([checkIn(addDays(TODAY, -1), 1, { habitId: 'walk' })], []);
    const totalFor = (id: string, day: string) => logFor(logs, id).totals.get(day) ?? null;
    const taps = [
      { id: 'water', day: TODAY, at: 1 },
      { id: 'water', day: TODAY, at: 2 },
      { id: 'walk', day: TODAY, at: 3 },
      { id: 'walk', day: TODAY, at: 4 },
      { id: 'old', day: TODAY, at: 5 },
      { id: 'gone', day: TODAY, at: 6 },
    ];
    const first = planTaps(taps, 0, habits, totalFor);
    expect(first.checkIns).toEqual([
      { habitId: 'water', day: TODAY, change: { type: 'add', amount: 1 } },
      { habitId: 'water', day: TODAY, change: { type: 'add', amount: 1 } },
      { habitId: 'walk', day: TODAY, change: { type: 'add', amount: 1 } },
    ]);
    expect(first.appliedUntil).toBe(6);
    expect(planTaps(taps, first.appliedUntil, habits, totalFor)).toEqual({ checkIns: [], appliedUntil: 6 });
    expect(planTaps(taps, 2, habits, totalFor).checkIns.map((c) => c.habitId)).toEqual(['walk']);
  });
});
