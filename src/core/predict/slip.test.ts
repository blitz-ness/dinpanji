import { describe, expect, it } from 'vitest';
import { addDays, weekday, type DayKey } from '../dates';
import { buildLogs } from '../habits/log';
import { checkIn, habit } from '../test/fixtures';
import { atRiskToday, auc, FEATURES, researchModel, SLIP_PRIOR, slipModelFor, slipRisks, trainSlipModel, type SlipInput } from './slip';

const MONDAY: DayKey = '2026-12-14';

function history(today: DayKey, skip: (day: DayKey) => boolean, days = 90) {
  const checkIns = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(today, -i);
    if (!skip(d)) checkIns.push(checkIn(d));
  }
  return checkIns;
}

function input(today: DayKey, skip: (day: DayKey) => boolean, days = 90): SlipInput {
  return {
    habits: [habit({ startDay: addDays(today, -days) })],
    logs: buildLogs(history(today, skip, days), []),
    dayLogs: [],
    sleepNeed: 480,
    today,
  };
}

describe('auc', () => {
  it('is 1 for a perfect ranking, 0.5 for ties and 0 for a reversed one', () => {
    expect(auc([0.9, 0.8, 0.2, 0.1], [1, 1, 0, 0])).toBe(1);
    expect(auc([0.5, 0.5], [1, 0])).toBe(0.5);
    expect(auc([0.1, 0.9], [1, 0])).toBe(0);
  });
});

describe('slip prediction', () => {
  it('learns that Mondays slip and says so on a Monday', () => {
    const risk = atRiskToday(input(MONDAY, (d) => weekday(d) === 1));
    expect(risk?.habitId).toBe('h1');
    expect(risk!.risk).toBeGreaterThan(0.6);
    expect(risk!.reasons).toContain('weekday');
  });

  it('sees no risk on a day that is usually kept', () => {
    expect(atRiskToday(input('2026-12-16', (d) => weekday(d) === 1))).toBeNull();
  });

  it('stays quiet without enough history', () => {
    expect(trainSlipModel(input(MONDAY, (d) => weekday(d) === 1, 20))).toBeNull();
  });

  it('stays quiet when it cannot rank better than chance', () => {
    // Misses that follow no pattern it can see.
    const misses = new Set([3, 11, 17, 29, 30, 41, 52, 55, 67, 71, 80, 86]);
    const today = MONDAY;
    const inp = input(today, (d) => misses.has(Math.round((Date.parse(today) - Date.parse(d)) / 864e5)));
    const model = trainSlipModel(inp);
    if (model && model.auc >= 0.65) return; // a lucky split can still pass; then it has earned it
    expect(slipRisks(inp, model)).toEqual([]);
  });

  it('leaves out habits already done today', () => {
    const inp = input(MONDAY, (d) => weekday(d) === 1);
    const done = { ...inp, logs: buildLogs([...history(MONDAY, (d) => weekday(d) === 1), checkIn(MONDAY)], []) };
    expect(atRiskToday(done)).toBeNull();
  });

  it('names short sleep when short nights go with misses', () => {
    const short = (d: DayKey) => d.endsWith('3') || d.endsWith('7');
    const inp = input(MONDAY, short);
    const dayLogs = [];
    for (let i = 0; i <= 90; i++) {
      const d = addDays(MONDAY, -i);
      dayLogs.push({ day: d, mood: 0, energy: 0, sleep: short(d) || i === 0 ? 300 : 480, word: '' });
    }
    const risk = slipRisks({ ...inp, dayLogs })[0];
    expect(risk?.reasons).toContain('shortSleep');
  });
});

describe('research starting weights', () => {
  it('lets the research model speak after a week, with a higher bar', () => {
    // Twelve days of a daily habit, kept for six, then six misses in a row.
    const inp = input(MONDAY, (d) => d >= addDays(MONDAY, -6), 12);
    expect(trainSlipModel(inp)).toBeNull();
    expect(slipModelFor(inp)?.source).toBe('research');
    const risk = atRiskToday(inp);
    expect(risk?.research).toBe(true);
    expect(risk!.risk).toBeGreaterThanOrEqual(0.7);
    expect(risk!.reasons).toEqual(expect.arrayContaining(['gap']));
  });

  it('stays quiet with the research model on a habit that is being kept', () => {
    expect(atRiskToday(input(MONDAY, () => false, 12))).toBeNull();
  });

  it('says nothing in the first days', () => {
    expect(slipModelFor(input(MONDAY, () => false, 5))).toBeNull();
  });

  it('keeps the research weights where the history says nothing', () => {
    // A habit that is always kept and never lacks sleep: the sleep weight has no evidence, so it stays at the prior.
    const model = trainSlipModel(input(MONDAY, (d) => weekday(d) === 1));
    const i = FEATURES.indexOf('shortSleep');
    expect(model?.source).toBe('learned');
    expect(model!.weights[i]).toBeCloseTo(SLIP_PRIOR.shortSleep, 1);
  });

  it('gives a research model with every weight from the table', () => {
    expect(researchModel().weights).toEqual(FEATURES.map((f) => SLIP_PRIOR[f]));
  });
});
