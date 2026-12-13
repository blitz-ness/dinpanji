import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { normaliseHabit } from '../habits/habit';
import { buildLogs } from '../habits/log';
import type { CheckIn } from '../habits/types';
import { MIN_GROUP_DAYS, MIN_LOGGED_DAYS, compare, findPatterns, recentDays, type PatternInput } from './patterns';

const TODAY = '2026-12-13';
const day = (i: number) => addDays(TODAY, -i);

function input(overrides: Partial<PatternInput> = {}): PatternInput {
  return { logs: [], habits: [], habitLogs: new Map(), focusByDay: new Map(), oneThings: new Map(), today: TODAY, ...overrides };
}

describe('comparing two groups', () => {
  it('needs enough days on each side', () => {
    expect(compare([5, 5, 5, 5], [1, 1, 1, 1, 1], 0.5)).toBeNull();
  });

  it('ignores small or noisy gaps', () => {
    expect(compare([3, 3, 3, 3, 3.2], [3, 3, 3, 3, 3], 0.5)).toBeNull();
    expect(compare([1, 5, 1, 5, 5, 1], [3, 3, 2, 4, 3, 2], 0.5)).toBeNull();
  });

  it('reports a clear, steady gap', () => {
    const c = compare([4, 5, 4, 4, 5], [2, 3, 2, 2, 3], 0.5);
    expect(c).toMatchObject({ withAvg: 4.4, withoutAvg: 2.4, daysWith: 5, daysWithout: 5 });
    expect(c?.strength).toBeGreaterThan(2);
  });
});

describe('finding patterns', () => {
  it('waits for two weeks of check-ins', () => {
    const logs: DayLog[] = Array.from({ length: MIN_LOGGED_DAYS - 1 }, (_, i) => ({ day: day(i), mood: 3, energy: 3, sleep: 0, word: '' }));
    expect(findPatterns(input({ logs }))).toEqual({ loggedDays: MIN_LOGGED_DAYS - 1, patterns: [] });
  });

  it('finds that good sleep goes with more energy and longer focus', () => {
    const logs: DayLog[] = [];
    const focusByDay = new Map<string, number>();
    for (let i = 0; i < 20; i++) {
      const good = i % 2 === 0;
      logs.push({ day: day(i), mood: 3, energy: good ? 4 + (i % 4 === 0 ? 1 : 0) : 2, sleep: good ? 480 : 330, word: '' });
      focusByDay.set(day(i), good ? 90 + i : 20);
    }
    const { patterns } = findPatterns(input({ logs, focusByDay }));
    const kinds = patterns.map((p) => `${p.factor.kind}:${p.outcome}`);
    expect(kinds).toContain('sleep:energy');
    expect(kinds).toContain('sleep:focus');
    expect(kinds).not.toContain('sleep:mood');
  });

  it('compares a habit only on days it was planned and not rested', () => {
    const habit = { ...normaliseHabit('walk', { name: 'Walk', startDay: day(30) }, TODAY) };
    const checkIns: CheckIn[] = [];
    const logs: DayLog[] = [];
    for (let i = 0; i < 20; i++) {
      const walked = i % 3 !== 0;
      if (walked) checkIns.push({ habitId: 'walk', day: day(i), device: 'a', amount: 1, tiny: false, at: i });
      logs.push({ day: day(i), mood: walked ? 4 + (i % 2) : 2, energy: 3, sleep: 0, word: '' });
    }
    const habitLogs = buildLogs(checkIns, [{ habitId: 'walk', day: day(0) }]);
    const { patterns } = findPatterns(input({ logs, habits: [habit], habitLogs }));
    const walk = patterns.find((p) => p.factor.kind === 'habit');
    expect(walk).toMatchObject({ outcome: 'mood', factor: { kind: 'habit', habitId: 'walk', name: 'Walk' } });
    expect((walk?.daysWith ?? 0) + (walk?.daysWithout ?? 0)).toBe(19);
  });

  it('never reports more than five, and never from a group that is too small', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ mood: fc.integer({ min: 0, max: 5 }), energy: fc.integer({ min: 0, max: 5 }), sleep: fc.constantFrom(0, 300, 480) }),
          {
            maxLength: 60,
          },
        ),
        (rows) => {
          const logs = rows.map((r, i) => ({ day: day(i), word: '', ...r }));
          const { patterns } = findPatterns(input({ logs }));
          expect(patterns.length).toBeLessThanOrEqual(5);
          for (const p of patterns) {
            expect(p.daysWith).toBeGreaterThanOrEqual(MIN_GROUP_DAYS);
            expect(p.daysWithout).toBeGreaterThanOrEqual(MIN_GROUP_DAYS);
          }
        },
      ),
    );
  });
});

describe('the last two weeks', () => {
  it('fills days without a check-in with zeros', () => {
    const days = recentDays([{ day: TODAY, mood: 4, energy: 2, sleep: 0, word: '' }], TODAY);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ day: day(13), mood: 0, energy: 0 });
    expect(days[13]).toEqual({ day: TODAY, mood: 4, energy: 2 });
  });
});
