import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import type { BurnoutCheck } from './cbi';
import {
  balanceForecast,
  balanceState,
  baselineOf,
  calibrate,
  dayInputs,
  daysAhead,
  EMPTY_INPUTS,
  PRIOR_CALIBRATION,
  PRIOR_WEIGHTS,
  startingWeights,
  strainSeries,
  validate,
  zScore,
  type DayInputs,
} from './model';
import type { WorkDay } from './work';

const TODAY = '2026-12-14';
const WORK_DAYS = [1, 2, 3, 4, 5];

/** Days ending today, with steady inputs and an optional heavy last stretch. */
function history(count: number, heavyLast = 0, heavy: Partial<DayInputs> = {}): DayInputs[] {
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(TODAY, -(count - 1 - i));
    const wobble = (i % 3) - 1;
    const base: DayInputs = {
      day,
      ...EMPTY_INPUTS,
      meetings: 120 + wobble * 20,
      span: 540 + wobble * 30,
      after: 20 + wobble * 10,
      sleep: 450,
    };
    return i >= count - heavyLast ? { ...base, ...heavy } : base;
  });
}

function check(day: string, answer: number): BurnoutCheck {
  return { day, answers: Array(7).fill(answer) };
}

const workDay = (day: string, meetings: number): WorkDay => ({
  day,
  work: 0,
  after: 0,
  mixed: 0,
  mixedAfter: 0,
  span: 0,
  meetings,
  meetingCount: 3,
  chain: 60,
  meetingsAfter: 0,
  hasApps: false,
  hasCalendar: true,
});

describe('baselines', () => {
  it('needs seven days and clamps z', () => {
    expect(baselineOf([1, 2, 3])).toBeNull();
    const base = baselineOf([10, 10, 10, 10, 10, 10, 10])!;
    expect(base.median).toBe(10);
    expect(zScore(1000, base)).toBe(3);
  });
});

describe('strain', () => {
  it('rises over a heavy week and names the cause', () => {
    const days = history(35, 7, { meetings: 420, after: 180 });
    const series = strainSeries(days, { weights: PRIOR_WEIGHTS, calibration: PRIOR_CALIBRATION, checks: [], drained: [] });
    const before = series[series.length - 8]!;
    const last = series[series.length - 1]!;
    expect(last.mean).toBeGreaterThan(before.mean + 0.5);
    const out = balanceForecast({ days, ahead: [], checks: [], drained: [], today: TODAY, workDays: WORK_DAYS });
    expect(
      out.reasons
        .map((r) => r.feature)
        .slice(0, 2)
        .sort(),
    ).toEqual(['after', 'meetings']);
    expect(out.reasons.reduce((s, r) => s + r.share, 0)).toBeLessThanOrEqual(1.0001);
  });

  it('moves toward a drained tap', () => {
    const days = history(20);
    const calm = strainSeries(days, { weights: PRIOR_WEIGHTS, calibration: PRIOR_CALIBRATION, checks: [], drained: [] });
    const tapped = strainSeries(days, {
      weights: PRIOR_WEIGHTS,
      calibration: PRIOR_CALIBRATION,
      checks: [],
      drained: [{ day: TODAY, level: 4 }],
    });
    expect(tapped.at(-1)!.mean).toBeGreaterThan(calm.at(-1)!.mean + 0.3);
  });
});

describe('calibrate', () => {
  it('starts at the priors and learns a clear line', () => {
    expect(calibrate([])).toEqual({ a: 40, b: 15 });
    const pairs = Array.from({ length: 60 }, (_, i) => ({ strain: (i % 7) - 3, score: 30 + 20 * ((i % 7) - 3) }));
    const c = calibrate(pairs);
    expect(c.a).toBeCloseTo(30, 0);
    expect(c.b).toBeGreaterThan(18);
  });
});

describe('balanceForecast', () => {
  it('waits for a week of data, then gives an early guess, then is ready', () => {
    const base = { ahead: [], drained: [], today: TODAY, workDays: WORK_DAYS };
    expect(balanceForecast({ ...base, days: history(5), checks: [] }).readiness).toBe('none');
    expect(balanceForecast({ ...base, days: history(10), checks: [] }).readiness).toBe('early');
    const ready = balanceForecast({ ...base, days: history(20), checks: [check(addDays(TODAY, -7), 2), check(TODAY, 2)] });
    expect(ready.readiness).toBe('ready');
    expect(ready.ahead).toHaveLength(2);
    expect(ready.now!.score).toBeGreaterThanOrEqual(0);
  });

  it('forecasts more strain with a packed calendar, and less with fewer meetings', () => {
    const ahead = Array.from({ length: 14 }, (_, i) => workDay(addDays(TODAY, i + 1), 170));
    const input = { days: history(30), ahead, checks: [], drained: [], today: TODAY, workDays: WORK_DAYS };
    const packed = balanceForecast(input).ahead.at(-1)!;
    const lighter = balanceForecast({ ...input, whatIf: 'fewerMeetings' }).ahead.at(-1)!;
    const empty = balanceForecast({ ...input, ahead: [] }).ahead.at(-1)!;
    expect(packed.score).toBeGreaterThan(lighter.score);
    expect(packed.high).toBeGreaterThan(empty.high);
  });

  it('lists inputs it has never seen', () => {
    const out = balanceForecast({ days: history(20), ahead: [], checks: [], drained: [], today: TODAY, workDays: WORK_DAYS });
    expect(out.missing).toContain('hrv');
    expect(out.missing).not.toContain('meetings');
  });
});

describe('daysAhead', () => {
  it('takes one working day off', () => {
    const ahead = [workDay(addDays(TODAY, 1), 300), workDay(addDays(TODAY, 2), 300)];
    const days = daysAhead(ahead, TODAY, 'dayOff', WORK_DAYS);
    expect(days[0]!.meetings).toBe(0);
    expect(days[1]!.meetings).toBe(300);
    expect(days[2]!.meetings).toBeNull();
  });
});

describe('validate', () => {
  it('needs four checks, then scores the model against the plain average', () => {
    const days = history(60);
    const scores = [30, 32, 31, 33].map((score, i) => ({ day: addDays(TODAY, -21 + i * 7), score }));
    expect(validate(days, scores.slice(0, 3), [], PRIOR_WEIGHTS)).toBeNull();
    const v = validate(days, scores, [], PRIOR_WEIGHTS)!;
    expect(v.tested).toBe(2);
    expect(v.average).toBeLessThan(3);
  });
});

describe('balanceState', () => {
  it('maps scores to states', () => {
    expect(balanceState(20)).toBe('steady');
    expect(balanceState(40)).toBe('stretched');
    expect(balanceState(60)).toBe('strained');
    expect(balanceState(80)).toBe('atRisk');
  });
});

describe('dayInputs', () => {
  it('keeps unknown apart from zero', () => {
    const days = dayInputs({
      work: [{ ...workDay(TODAY, 90), hasApps: true, work: 100, mixed: 40, after: 10, mixedAfter: 20, meetingsAfter: 30, span: 500 }],
      signals: [{ day: TODAY, restingHr: 0, hrv: 45, late: -1, computer: 200, computerStretch: 95 }],
      dayLogs: [{ day: addDays(TODAY, -1), mood: 4, energy: 0, sleep: 420 }],
      moves: [],
      movesTracked: true,
      today: TODAY,
    });
    expect(days).toHaveLength(2);
    const [yesterday, today] = days;
    expect(yesterday).toMatchObject({ sleep: 420, mood: 4, energy: null, meetings: null, move: 0 });
    expect(today).toMatchObject({ meetings: 90, workApps: 120, after: 50, span: 500, restingHr: null, hrv: 45, late: null, stretch: 95 });
  });
});

describe('startingWeights', () => {
  it('lays sane shared weights over research and drops the rest', () => {
    const w = startingWeights({ weights: { sleep: -0.6, hrv: Number.NaN, move: 9, nope: 1 } });
    expect(w.sleep).toBe(-0.6);
    expect(w.hrv).toBe(PRIOR_WEIGHTS.hrv);
    expect(w.move).toBe(PRIOR_WEIGHTS.move);
    expect(startingWeights(null)).toEqual(PRIOR_WEIGHTS);
  });
});
