import { describe, expect, it } from 'vitest';

import { addDays, weekday, type DayKey } from '../dates';
import {
  ASK_GAP,
  askNow,
  bestMinute,
  LIFE_KEYS,
  MAX_A_DAY,
  noteLog,
  parseLifeState,
  planAsks,
  type LifeDay,
  type LifeKey,
  type LifeState,
  type LifeTopic,
} from './life';

const TODAY = '2026-12-17'; // a Thursday
const EMPTY: LifeState = { logs: {}, asks: [] };
const at = (x: Partial<LifeDay> = {}): LifeDay => ({
  today: TODAY,
  now: 8 * 60,
  wake: 7 * 60,
  sleep: 23 * 60,
  isOff: (d) => [0, 6].includes(weekday(d)),
  isQuiet: () => false,
  busy: () => [],
  canSend: true,
  ...x,
});
/** An area done on these days and due on every other. */
const topic = (key: LifeKey, done: DayKey[] = []): LifeTopic => ({
  key,
  due: (d) => !done.includes(d),
  done: (d) => done.includes(d),
});
const logged = (key: LifeKey, days: [DayKey, number][]) => days.reduce((s, [d, m]) => noteLog(s, key, d, m), EMPTY);
const past = (n: number) => addDays(TODAY, -n);

describe('bestMinute', () => {
  it('starts in the fitting part of the day', () => {
    expect(bestMinute(EMPTY, topic('plan'), TODAY, at())).toBeLessThan(9 * 60);
    expect(bestMinute(EMPTY, topic('reading'), TODAY, at())).toBeGreaterThan(21 * 60);
  });

  it('moves to when you really log', () => {
    const state = logged(
      'reading',
      [1, 2, 3, 6, 7].map((n) => [past(n), 13 * 60 + 10]),
    );
    expect(Math.abs(bestMinute(state, topic('reading'), TODAY, at()) - 790)).toBeLessThanOrEqual(15);
  });

  it('keeps working days and days off apart', () => {
    const state = logged('body', [
      ...[1, 2, 3, 6, 7, 8].map((n): [DayKey, number] => [past(n), 18 * 60]),
      ...[4, 5, 11, 12, 18, 19].map((n): [DayKey, number] => [past(n), 9 * 60]),
    ]);
    expect(Math.abs(bestMinute(state, topic('body'), TODAY, at()) - 18 * 60)).toBeLessThanOrEqual(15);
    expect(Math.abs(bestMinute(state, topic('body'), '2026-12-19', at()) - 9 * 60)).toBeLessThanOrEqual(15);
  });

  it('moves away from a time that keeps being ignored', () => {
    const first = bestMinute(EMPTY, topic('body'), TODAY, at());
    const asks = [1, 2, 3, 4].map((n) => ({ key: 'body' as const, day: past(n), minute: first, sent: true }));
    expect(Math.abs(bestMinute({ ...EMPTY, asks }, topic('body'), TODAY, at()) - first)).toBeGreaterThanOrEqual(45);
    // Being left alone says nothing when no notification could go out.
    const unsent = asks.map((a) => ({ ...a, sent: false }));
    expect(bestMinute({ ...EMPTY, asks: unsent }, topic('body'), TODAY, at())).toBe(first);
  });
});

describe('planAsks', () => {
  const all = LIFE_KEYS.map((k) => topic(k));

  it('keeps to a few a day, well apart, while you are awake', () => {
    for (const [wake, sleep] of [
      [7 * 60, 23 * 60],
      [5 * 60, 21 * 60],
      [10 * 60, 2 * 60],
      [14 * 60, 6 * 60],
    ] as const) {
      const { asks } = planAsks(EMPTY, all, at({ now: 0, wake, sleep }));
      expect(asks.length).toBeGreaterThan(0);
      for (const day of new Set(asks.map((a) => a.day))) {
        const minutes = asks.filter((a) => a.day === day).map((a) => a.minute);
        expect(minutes.length).toBeLessThanOrEqual(MAX_A_DAY);
        minutes.slice(1).forEach((m, i) => expect(m - minutes[i]!).toBeGreaterThanOrEqual(ASK_GAP));
        for (const m of minutes) {
          expect(m).toBeGreaterThanOrEqual(wake);
          expect(m).toBeLessThan(sleep > wake ? sleep : 24 * 60);
        }
      }
    }
  });

  it('lets every area have its turn over a week of opening the app', () => {
    let state = EMPTY;
    for (let i = 0; i < 8; i++) state = planAsks(state, all, at({ today: addDays(TODAY, i), now: 5 }));
    expect(new Set(state.asks.filter((a) => a.day < addDays(TODAY, 8)).map((a) => a.key)).size).toBe(LIFE_KEYS.length);
  });

  it('never asks about what is done, in a gentle season, or twice a day', () => {
    expect(planAsks(EMPTY, [topic('body', [TODAY])], at()).asks.some((a) => a.day === TODAY)).toBe(false);
    expect(planAsks(EMPTY, all, at({ isQuiet: () => true })).asks).toEqual([]);
    const asked: LifeState = { ...EMPTY, asks: [{ key: 'body', day: TODAY, minute: 400, sent: true }] };
    expect(planAsks(asked, [topic('body')], at()).asks.filter((a) => a.day === TODAY)).toHaveLength(1);
  });

  it('drops an ask still to come once you log, and planning twice changes nothing', () => {
    const planned = planAsks(EMPTY, [topic('reading')], at());
    expect(planned.asks[0]).toMatchObject({ key: 'reading', day: TODAY, sent: true });
    expect(planAsks(planned, [topic('reading')], at())).toEqual(planned);
    expect(planAsks(planned, [topic('reading', [TODAY])], at()).asks.some((a) => a.day === TODAY)).toBe(false);
  });

  it('waits until a meeting is over', () => {
    const free = planAsks(EMPTY, [topic('body')], at()).asks[0]!.minute;
    const busy = () => [
      { start: free + 25, end: free + 50 },
      { start: free - 30, end: free + 30 },
    ];
    expect(planAsks(EMPTY, [topic('body')], at({ busy })).asks[0]!.minute).toBeGreaterThanOrEqual(free + 50);
  });

  it('thins out for someone who is away, and goes quiet after being ignored', () => {
    const days = planAsks(EMPTY, [topic('body')], at()).asks.map((a) => a.day);
    expect(days.length).toBeLessThan(6);
    const asks = [1, 3, 5, 8, 12].map((n) => ({ key: 'body' as const, day: past(n), minute: 1100, sent: true }));
    expect(planAsks({ ...EMPTY, asks }, [topic('body')], at()).asks.some((a) => a.day === TODAY)).toBe(false);
    // Logging once makes it speak up again.
    const back = noteLog({ ...EMPTY, asks }, 'body', past(1), 1000);
    expect(planAsks(back, [topic('body', [past(1)])], at()).asks.some((a) => a.day === TODAY)).toBe(true);
  });

  it('asks on Today when the moment has only just passed, without a notification', () => {
    const best = bestMinute(EMPTY, topic('body'), TODAY, at());
    const state = planAsks(EMPTY, [topic('body')], at({ now: best + 60 }));
    expect(state.asks[0]).toEqual({ key: 'body', day: TODAY, minute: best, sent: false });
    expect(askNow(state, [topic('body')], TODAY, best + 60)).toBe('body');
  });
});

describe('askNow', () => {
  const state: LifeState = { ...EMPTY, asks: [{ key: 'body', day: TODAY, minute: 1000, sent: true }] };

  it('stands for a while, until it is logged', () => {
    expect(askNow(state, [topic('body')], TODAY, 999)).toBeNull();
    expect(askNow(state, [topic('body')], TODAY, 1000)).toBe('body');
    expect(askNow(state, [topic('body')], TODAY, 1180)).toBeNull();
    expect(askNow(state, [topic('body', [TODAY])], TODAY, 1010)).toBeNull();
    expect(askNow(state, [], TODAY, 1010)).toBeNull();
  });
});

describe('parseLifeState', () => {
  it('keeps what it wrote and drops what it cannot read', () => {
    const state = planAsks(logged('body', [[past(1), 600]]), [topic('body')], at());
    expect(parseLifeState(JSON.stringify(state))).toEqual(state);
    for (const raw of [null, '', '{', '[]', '7', '{"logs":[],"asks":{}}']) expect(parseLifeState(raw)).toEqual(EMPTY);
    const bad = '{"logs":{"body":{"x":1,"2026-12-01":9999,"2026-12-02":60}},"asks":[null,{"key":"no","day":"2026-12-01","minute":1}]}';
    expect(parseLifeState(bad)).toEqual({ logs: { body: { '2026-12-02': 60 } }, asks: [] });
  });
});
