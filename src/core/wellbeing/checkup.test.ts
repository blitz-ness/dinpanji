import { describe, expect, it } from 'vitest';

import type { Move } from '../body/body';
import { addDays } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { buildLogs } from '../habits/log';
import { checkIn, habit, TODAY } from '../test/fixtures';
import { bmi, checkup, parseBodySize, type CheckupInput } from './checkup';

function input(over: Partial<CheckupInput> = {}): CheckupInput {
  return {
    age: 30,
    habits: [],
    logs: new Map(),
    moves: [],
    bodyOn: false,
    dayLogs: [],
    dayLogOn: false,
    attention: [],
    attentionOn: false,
    sleepNeed: 480,
    today: TODAY,
    ...over,
  };
}

const byId = (checks: ReturnType<typeof checkup>) => new Map(checks.map((c) => [c.id, c]));

describe('checkup', () => {
  it("can't tell anything with nothing logged, and points to a way in", () => {
    const checks = byId(checkup(input()));
    for (const c of checks.values()) expect(c.status).toBe('unknown');
    expect(checks.get('move')!.fix).toEqual({ pack: 'body' });
    expect(checks.get('sleep')!.fix).toEqual({ area: 'dayLog' });
    expect(checks.get('plants')!.fix).toEqual({ pack: 'food' });
  });

  it('counts logged movement and walking habits against 150 minutes', () => {
    const moves: Move[] = [
      { id: 'm1', day: TODAY, kind: 'endurance', minutes: 60, at: 0 },
      { id: 'm2', day: addDays(TODAY, -2), kind: 'strength', minutes: 20, at: 0 },
    ];
    const walk = habit({ id: 'w', emoji: '🚶', kind: 'minutes', target: 30 });
    const checkIns = [0, 1, 2].map((i) => checkIn(addDays(TODAY, -i), 30, { habitId: 'w' }));
    const checks = byId(checkup(input({ bodyOn: true, moves, habits: [walk], logs: buildLogs(checkIns, []) })));
    expect(checks.get('move')).toMatchObject({ status: 'good', value: 150, goal: 150, fix: null });
    expect(checks.get('strength')).toMatchObject({ status: 'gap', value: 1, goal: 2 });
  });

  it('asks more of under-18s', () => {
    const moves: Move[] = [{ id: 'm1', day: TODAY, kind: 'endurance', minutes: 200, at: 0 }];
    const checks = byId(checkup(input({ age: 15, bodyOn: true, moves })));
    expect(checks.get('move')).toMatchObject({ status: 'gap', goal: 420 });
    expect(checks.get('strength')!.goal).toBe(3);
  });

  it('judges sleep by the debt against the need', () => {
    const night = (i: number, sleep: number): DayLog => ({ day: addDays(TODAY, -i), mood: 0, energy: 0, sleep, word: '' });
    const short = Array.from({ length: 14 }, (_, i) => night(i, 6 * 60));
    expect(byId(checkup(input({ dayLogOn: true, dayLogs: short }))).get('sleep')).toMatchObject({ status: 'gap', fix: { pack: 'sleep' } });
    const fine = Array.from({ length: 14 }, (_, i) => night(i, 8 * 60));
    expect(byId(checkup(input({ dayLogOn: true, dayLogs: fine }))).get('sleep')!.status).toBe('good');
  });

  it('counts fruit and vegetable days from habits', () => {
    const veg = habit({ id: 'v', emoji: '🥦' });
    const logs = buildLogs(
      [0, 1, 2, 3, 4].map((i) => checkIn(addDays(TODAY, -i), 1, { habitId: 'v' })),
      [],
    );
    expect(byId(checkup(input({ habits: [veg], logs }))).get('plants')).toMatchObject({ status: 'good', value: 5 });
    expect(byId(checkup(input({ habits: [veg] }))).get('plants')).toMatchObject({ status: 'gap', value: 0, fix: { pack: 'food' } });
  });

  it('counts kept phone intentions for the evening screens check', () => {
    const attention = [0, 1, 2, 3].map((i) => ({
      day: addDays(TODAY, -i),
      phoneLimit: 60,
      kept: 1 as const,
      offlineStart: -1,
      offlineMinutes: 0,
    }));
    expect(byId(checkup(input({ attentionOn: true, attention }))).get('screens')).toMatchObject({ status: 'good', value: 4 });
  });
});

describe('body size', () => {
  it('works out BMI to one decimal', () => {
    expect(bmi(170, 65)).toBe(22.5);
    expect(bmi(0, 65)).toBeNull();
  });

  it('keeps only sensible heights and weights', () => {
    expect(parseBodySize('{"height":170.4,"weight":64.6}')).toEqual({ height: 170, weight: 65 });
    expect(parseBodySize('{"height":20,"weight":900}')).toEqual({ height: 0, weight: 0 });
    expect(parseBodySize('nope')).toEqual({ height: 0, weight: 0 });
  });

  it('settles the screens check from measured late-night phone use', () => {
    const signals = Array.from({ length: 7 }, (_, i) => ({
      day: addDays(TODAY, -i),
      restingHr: 0,
      hrv: 0,
      deep: 0,
      rem: 0,
      screen: 0,
      unlocks: 0,
      late: i < 4 ? 5 : 90,
    }));
    const screens = checkup(input({ signals })).find((c) => c.id === 'screens')!;
    expect(screens).toMatchObject({ status: 'good', value: 4 });
    const lateWeek = signals.map((s) => ({ ...s, late: 120 }));
    expect(checkup(input({ signals: lateWeek })).find((c) => c.id === 'screens')).toMatchObject({ status: 'gap', value: 0 });
  });
});
