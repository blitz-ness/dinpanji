import { describe, expect, it } from 'vitest';

import { charge, chargeLevel, feelPart, heartPart, movePart, sleepPart } from './charge';
import { chargeSkip, parseCounts } from './counts';
import type { DayLog } from '../daylog/daylog';
import type { DaySignals } from '../signals/signals';

const today = '2026-12-15';
const log = (sleep: number, energy = 0): DayLog => ({ day: today, mood: 0, energy, sleep, word: '' });
const sig = (day: string, hrv: number, restingHr: number): DaySignals => ({
  day,
  hrv,
  restingHr,
  deep: 0,
  rem: 0,
  screen: 0,
  unlocks: 0,
  late: -1,
});
const week = (hrv: number, hr: number) =>
  ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].map((d) => sig(d, hrv, hr));

describe('parts', () => {
  it('reads sleep against need', () => {
    expect(sleepPart(480, 480)).toBe(1);
    expect(sleepPart(240, 480)).toBe(0);
    expect(sleepPart(360, 480)).toBe(0.5);
    expect(sleepPart(0, 480)).toBeNull();
  });
  it('reads the heart against its baseline', () => {
    expect(heartPart(1, 0)).toBe(1);
    expect(heartPart(0.7, 8)).toBe(0);
    expect(heartPart(null, null)).toBeNull();
    expect(heartPart(null, 4)).toBe(0.5);
  });
  it('reads steps gently and energy as a fallback', () => {
    expect(movePart(0)).toBeNull();
    expect(movePart(7000)).toBe(1);
    expect(movePart(3500)).toBeCloseTo(0.7);
    expect(feelPart(5)).toBe(1);
    expect(feelPart(0)).toBeNull();
  });
  it('names the level', () => {
    expect(chargeLevel(82)).toBe('high');
    expect(chargeLevel(55)).toBe('mid');
    expect(chargeLevel(20)).toBe('low');
  });
});

describe('charge', () => {
  it('is null with nothing read, or with steps alone', () => {
    expect(charge({ today, dayLogs: [], signals: [], vitals: [], sleepNeed: 480 })).toBeNull();
    expect(charge({ today, dayLogs: [], signals: [], vitals: [{ day: '2026-12-14', steps: 9000 }], sleepNeed: 480 })).toBeNull();
  });
  it('is full after a good night with a calm heart', () => {
    const c = charge({
      today,
      dayLogs: [log(480)],
      signals: [...week(50, 60), sig(today, 55, 58)],
      vitals: [{ day: '2026-12-14', steps: 8000 }],
      sleepNeed: 480,
    });
    expect(c?.score).toBe(100);
    expect(c?.parts.map((p) => p.part)).toEqual(['sleep', 'heart', 'move']);
  });
  it('drops after a short night and a strained heart, and uses feel only without the watch', () => {
    const strained = charge({ today, dayLogs: [log(300, 5)], signals: [...week(50, 60), sig(today, 36, 67)], vitals: [], sleepNeed: 480 });
    expect(strained?.level).toBe('low');
    expect(strained?.parts.some((p) => p.part === 'feel')).toBe(false);
    const noWatch = charge({ today, dayLogs: [log(480, 3)], signals: [], vitals: [], sleepNeed: 480 });
    expect(noWatch?.parts.map((p) => p.part)).toEqual(['sleep', 'feel']);
    expect(noWatch?.score).toBe(Math.round((100 * (0.45 + 0.3 * 0.5)) / 0.75));
  });
  it('leaves out the parts the person chose not to count', () => {
    const c = charge({
      today,
      dayLogs: [log(480)],
      signals: [...week(50, 60), sig(today, 36, 67)],
      vitals: [{ day: '2026-12-14', steps: 8000 }],
      sleepNeed: 480,
      skip: ['heart'],
    });
    expect(c?.parts.map((p) => p.part)).toEqual(['sleep', 'move']);
    expect(c?.score).toBe(100);
  });
});

describe('counts', () => {
  it('reads a saved choice and drops unknown words', () => {
    expect(parseCounts(undefined)).toBeNull();
    expect(parseCounts('nope')).toBeNull();
    expect(parseCounts('["focus","sleep","weather"]')).toEqual(['sleep', 'focus']);
  });
  it('maps a choice to the Charge parts to skip', () => {
    expect(chargeSkip(null)).toEqual([]);
    expect(chargeSkip(['sleep', 'calm'])).toEqual(['heart', 'move']);
  });
});
