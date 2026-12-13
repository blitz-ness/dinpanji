import { describe, expect, it } from 'vitest';
import { addDays } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { TODAY } from '../test/fixtures';
import { guessToday, type DayGuessInput } from './dayGuess';

function logs(days: number, energyFor: (sleep: number, i: number) => number): DayLog[] {
  const out: DayLog[] = [];
  for (let i = 1; i <= days; i++) {
    const sleep = i % 3 === 0 ? 300 : 480;
    out.push({ day: addDays(TODAY, -i), mood: 3, energy: energyFor(sleep, i), sleep, word: '' });
  }
  return out;
}

function input(dayLogs: DayLog[], sleepToday: number): DayGuessInput {
  return { dayLogs, habits: [], logs: new Map(), sleepNeed: 480, sleepToday, today: TODAY };
}

describe('one-tap guess', () => {
  it('guesses low energy after a short night when that is the pattern', () => {
    const past = logs(30, (sleep) => (sleep < 400 ? 2 : 4));
    expect(guessToday(input(past, 300), 'energy')).toEqual({ value: 2, reason: 'shortSleep' });
    expect(guessToday(input(past, 480), 'energy')?.value).toBe(4);
  });

  it('waits for two weeks of check-ins', () => {
    expect(
      guessToday(
        input(
          logs(10, (s) => (s < 400 ? 2 : 4)),
          300,
        ),
        'energy',
      ),
    ).toBeNull();
  });

  it('stays quiet when it cannot beat your usual', () => {
    expect(
      guessToday(
        input(
          logs(30, () => 3),
          300,
        ),
        'mood',
      ),
    ).toBeNull();
  });

  it('learns from heart rate variability when a watch is connected', () => {
    const signals = [];
    const past: DayLog[] = [];
    for (let i = 1; i <= 30; i++) {
      const day = addDays(TODAY, -i);
      const low = i % 4 === 0;
      signals.push({ day, restingHr: 0, hrv: low ? 35 : 60, deep: 0, rem: 0, screen: 0, unlocks: 0, late: -1 });
      past.push({ day, mood: 3, energy: low ? 2 : 4, sleep: 0, word: '' });
    }
    signals.push({ day: TODAY, restingHr: 0, hrv: 34, deep: 0, rem: 0, screen: 0, unlocks: 0, late: -1 });
    const guess = guessToday({ ...input(past, 0), signals }, 'energy');
    expect(guess).toEqual({ value: 2, reason: 'hrvLow' });
  });
});
