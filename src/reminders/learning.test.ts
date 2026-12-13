import { describe, expect, it, vi } from 'vitest';

import { addDays } from '@/core/dates';
import { buildLogs } from '@/core/habits/log';
import { TODAY, checkIn, habit, rest } from '@/core/test/fixtures';

import { contextFor, firstCheckIns, learnedReminder, remindsOn, updateLearning } from './learning';

vi.mock('@/store/local', () => ({ getLocal: () => null, setLocal: () => true, removeLocal: () => undefined }));

const yesterday = addDays(TODAY, -1);

describe('remindsOn', () => {
  it('follows the habit’s days and needs a reminder', () => {
    expect(remindsOn(habit({ reminders: ['07:00'] }), TODAY)).toBe(true);
    expect(remindsOn(habit({ reminders: [] }), TODAY)).toBe(false);
    // TODAY is a Saturday (6).
    expect(remindsOn(habit({ reminders: ['07:00'], schedule: { type: 'weekdays', days: [1, 3] } }), TODAY)).toBe(false);
  });
});

describe('contextFor', () => {
  const h = habit({ reminders: ['07:00'] });
  it('is missed when the last reminded day was not done', () => {
    expect(contextFor(h, buildLogs([], []).get('h1') ?? { totals: new Map(), rests: new Set() }, new Set(), TODAY)).toBe('missed');
  });
  it('is kept after a done day or a rest day', () => {
    expect(contextFor(h, buildLogs([checkIn(yesterday)], []).get('h1')!, new Set(), TODAY)).toBe('kept');
    expect(contextFor(h, buildLogs([], [rest(yesterday)]).get('h1')!, new Set(), TODAY)).toBe('kept');
  });
});

describe('firstCheckIns', () => {
  it('takes the earliest check-in across devices', () => {
    const at = (h: number, m: number) => new Date(2026, 11, 11, h, m).getTime();
    const first = firstCheckIns(
      [
        checkIn(yesterday, 1, { at: at(9, 5) }),
        checkIn(yesterday, 1, { device: 'b', at: at(7, 40) }),
        checkIn(yesterday, 0, { at: at(6, 0) }),
      ],
      addDays(TODAY, -5),
    );
    expect(first.get(`h1|${yesterday}`)).toBe(7 * 60 + 40);
  });
});

describe('learnedReminder', () => {
  it('moves every reminder by the chosen offset, within the day', () => {
    const h = habit({ reminders: ['00:10', '21:00'] });
    const state = {
      habits: {
        h1: {
          time: { kept: {}, missed: {} },
          word: { kept: {}, missed: {} },
          picks: [{ from: TODAY, chosen: TODAY, ctx: 'kept' as const, offset: -30 as const, word: 'start' as const }],
          settled: null,
        },
      },
    };
    const out = learnedReminder(h, state);
    expect(out.habit.reminders).toEqual(['00:00', '20:30']);
    expect(out.word).toBe('start');
    expect(learnedReminder(habit({ id: 'other', reminders: ['07:00'] }), state)).toEqual({
      habit: habit({ id: 'other', reminders: ['07:00'] }),
      word: null,
    });
  });

  it('chooses for habits with reminders only, and forgets deleted ones', () => {
    const habits = [habit({ reminders: ['07:00'] }), habit({ id: 'h2', name: 'Walk' })];
    const s = updateLearning(
      { habits: { gone: { time: { kept: {}, missed: {} }, word: { kept: {}, missed: {} }, picks: [], settled: null } } },
      habits,
      new Map(),
      [],
      new Set(),
      TODAY,
      0,
      () => 0.5,
    );
    expect(Object.keys(s.habits)).toEqual(['h1']);
  });
});
