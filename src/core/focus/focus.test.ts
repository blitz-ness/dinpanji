import { describe, expect, it } from 'vitest';

import { dayKey, type DayKey } from '../dates';
import {
  craftStats,
  clampMinutes,
  flowStats,
  elapsedMs,
  endsAt,
  focusedMinutes,
  hoursAndMinutes,
  isFinished,
  normaliseRun,
  normaliseSession,
  pauseRun,
  remainingMs,
  resumeRun,
  scoreboard,
  sessionFrom,
  startRun,
  suggestedMinutes,
  type FocusSession,
} from './focus';

const MIN = 60_000;
const T0 = new Date(2026, 11, 13, 9, 0).getTime();

describe('focus run', () => {
  it('counts down and stops at zero', () => {
    const run = startRun('h1', 25, T0);
    expect(remainingMs(run, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(isFinished(run, T0 + 24 * MIN)).toBe(false);
    expect(isFinished(run, T0 + 25 * MIN)).toBe(true);
    expect(elapsedMs(run, T0 + 60 * MIN)).toBe(25 * MIN);
    expect(endsAt(run, T0)).toBe(T0 + 25 * MIN);
  });

  it('does not count paused time', () => {
    let run = startRun('', 25, T0);
    run = pauseRun(run, T0 + 5 * MIN);
    expect(elapsedMs(run, T0 + 30 * MIN)).toBe(5 * MIN);
    expect(endsAt(run, T0 + 30 * MIN)).toBeNull();
    expect(pauseRun(run, T0 + 40 * MIN)).toBe(run);
    run = resumeRun(run, T0 + 15 * MIN);
    expect(elapsedMs(run, T0 + 20 * MIN)).toBe(10 * MIN);
    expect(resumeRun(run, T0 + 21 * MIN)).toBe(run);
    expect(endsAt(run, T0 + 20 * MIN)).toBe(T0 + 35 * MIN);
  });

  it('keeps whole minutes and drops runs under a minute', () => {
    const run = startRun('h1', 50, T0);
    expect(focusedMinutes(run, T0 + 12.9 * MIN)).toBe(12);
    expect(sessionFrom(run, 'dev', T0 + 0.5 * MIN)).toBeNull();
    expect(sessionFrom(run, 'dev', T0 + 12 * MIN)).toEqual({
      id: `dev|${T0}`,
      habitId: 'h1',
      day: dayKey(new Date(T0)),
      start: T0,
      minutes: 12,
      device: 'dev',
    });
  });

  it('clamps lengths and suggests what is left of a target', () => {
    expect(clampMinutes(0)).toBe(1);
    expect(clampMinutes(500)).toBe(180);
    expect(clampMinutes(Number.NaN)).toBe(25);
    expect(suggestedMinutes(60, 20)).toBe(40);
    expect(suggestedMinutes(30, 28)).toBe(25);
    expect(suggestedMinutes(300, 0)).toBe(180);
  });

  it('reads saved runs and sessions defensively', () => {
    expect(normaliseRun(null)).toBeNull();
    expect(normaliseRun({ startedAt: 'x', plannedMinutes: 25 })).toBeNull();
    expect(normaliseRun({ startedAt: T0, plannedMinutes: 2, pausedMs: -5 })).toEqual({
      habitId: '',
      plannedMinutes: 2,
      startedAt: T0,
      pausedAt: null,
      pausedMs: 0,
    });
    expect(normaliseSession('a', { day: '2026-12-13', start: T0, minutes: 0, device: 'd' })).toBeNull();
    expect(normaliseSession('a', { day: 'nope', start: T0, minutes: 5, device: 'd' })).toBeNull();
    expect(normaliseSession('a', { day: '2026-12-13', start: T0, minutes: 999.4, device: 'd', habitId: 3 })).toEqual({
      id: 'a',
      habitId: '',
      day: '2026-12-13',
      start: T0,
      minutes: 180,
      device: 'd',
    });
  });
});

describe('scoreboard', () => {
  const s = (day: string, minutes: number): FocusSession => ({ id: `${day}|${minutes}`, habitId: '', day, start: 0, minutes, device: 'd' });

  it('adds up today, this week and earlier weeks', () => {
    // 2026-12-13 is a Sunday; weeks start on Monday (1).
    const board = scoreboard(
      [s('2026-12-13', 25), s('2026-12-13', 50), s('2026-12-08', 90), s('2026-12-06', 30), s('2026-10-01', 400), s('2026-12-14', 60)],
      '2026-12-13',
      1,
      3,
    );
    expect(board.todayMinutes).toBe(75);
    expect(board.sessionsToday).toBe(2);
    expect(board.weekMinutes).toBe(165);
    expect(board.weeks).toEqual([
      { weekStart: '2026-11-23', minutes: 0 },
      { weekStart: '2026-11-30', minutes: 30 },
      { weekStart: '2026-12-07', minutes: 165 },
    ]);
    expect(board.bestWeekMinutes).toBe(400);
  });

  it('splits minutes into hours', () => {
    expect(hoursAndMinutes(85)).toEqual({ hours: 1, minutes: 25 });
    expect(hoursAndMinutes(-3)).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('flow ratings', () => {
  const at = (day: string, hour: number, flow?: number) => {
    const start = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
    return { id: `a|${start}`, habitId: '', day: day as DayKey, start, minutes: 25, device: 'a', ...(flow ? { flow } : {}) };
  };

  it('keeps a rating from 1 to 5 and drops anything else', () => {
    expect(normaliseSession('a|1', { day: '2026-12-10', start: 1, minutes: 25, device: 'a', flow: 4 })?.flow).toBe(4);
    expect(normaliseSession('a|1', { day: '2026-12-10', start: 1, minutes: 25, device: 'a', flow: 9 })).not.toHaveProperty('flow');
  });

  it('averages the last month and finds the best part of the day', () => {
    const sessions = [
      at('2026-12-01', 9, 5),
      at('2026-12-02', 9, 4),
      at('2026-12-03', 9, 5),
      at('2026-12-04', 15, 2),
      at('2026-12-05', 15, 3),
      at('2026-12-06', 15, 2),
      at('2026-12-07', 20),
      at('2026-10-01', 20, 5),
    ];
    const stats = flowStats(sessions, '2026-12-10');
    expect(stats.rated).toBe(6);
    expect(stats.average).toBeCloseTo(21 / 6);
    expect(stats.bestPart).toBe('morning');
    expect(flowStats(sessions.slice(0, 2), '2026-12-10').bestPart).toBeNull();
  });
});

describe('how good the work was', () => {
  it('keeps only ratings from 1 to 3', () => {
    const row = { habitId: '', day: '2026-12-10', start: T0, minutes: 25, device: 'a' };
    expect(normaliseSession('a', { ...row, craft: 3 })?.craft).toBe(3);
    for (const craft of [0, 4, 1.5, '3']) expect(normaliseSession('a', { ...row, craft })).not.toHaveProperty('craft');
  });

  it('counts the proud ones of this month and the month before', () => {
    const rated = (day: DayKey, craft?: number) => ({ id: day + craft, habitId: '', day, start: T0, minutes: 25, device: 'a', craft });
    const list = [
      rated('2026-12-31', 3), // later than today
      rated('2026-12-30', 3),
      rated('2026-12-01', 1), // the first day of this window
      rated('2026-12-05'),
      rated('2026-11-30', 3),
      rated('2026-11-01', 2), // the first day of the window before
      rated('2026-10-31', 3),
    ];
    expect(craftStats(list, '2026-12-30')).toEqual({ rated: 2, proud: 1, ratedBefore: 2, proudBefore: 1 });
  });
});
