import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  MAX_SLEEP_MINUTES,
  MAX_WORD_LENGTH,
  MIN_SLEEP_MINUTES,
  cleanField,
  cleanSleep,
  cleanWord,
  needsCompany,
  nightSleep,
  nightWindow,
  normaliseDayLog,
  weekFeel,
  type DayLog,
} from './daylog';

const TODAY = '2026-12-13';

function log(day: string, mood = 0, energy = 0, sleep = 0, word = ''): DayLog {
  return { day, mood, energy, sleep, word };
}

describe('reading a stored check-in', () => {
  it('keeps what is valid and drops the rest', () => {
    expect(normaliseDayLog(TODAY, { mood: 4, energy: 9, sleep: 445, word: '  calm   day ' })).toEqual(log(TODAY, 4, 0, 445, 'calm day'));
    expect(normaliseDayLog(TODAY, { mood: 2.5, energy: '3' })).toBeNull();
    expect(normaliseDayLog('13/12/2026', { mood: 3 })).toBeNull();
    expect(normaliseDayLog(TODAY, {})).toBeNull();
  });

  it('keeps sleep inside its range', () => {
    expect(cleanSleep(0)).toBe(0);
    expect(cleanSleep(-5)).toBe(0);
    expect(cleanSleep(Number.NaN)).toBe(0);
    expect(cleanSleep(10)).toBe(MIN_SLEEP_MINUTES);
    expect(cleanSleep(99_999)).toBe(MAX_SLEEP_MINUTES);
  });

  it('never stores anything out of range', () => {
    fc.assert(
      fc.property(fc.anything(), fc.anything(), fc.anything(), fc.anything(), (mood, energy, sleep, word) => {
        const read = normaliseDayLog(TODAY, { mood, energy, sleep, word });
        if (!read) return;
        expect(read.mood).toBeGreaterThanOrEqual(0);
        expect(read.mood).toBeLessThanOrEqual(5);
        expect(read.energy).toBeGreaterThanOrEqual(0);
        expect(read.energy).toBeLessThanOrEqual(5);
        expect(read.sleep === 0 || (read.sleep >= MIN_SLEEP_MINUTES && read.sleep <= MAX_SLEEP_MINUTES)).toBe(true);
        expect(read.word.length).toBeLessThanOrEqual(MAX_WORD_LENGTH);
      }),
    );
  });

  it('cleans each field the same way as a stored row', () => {
    expect(cleanField('mood', 6)).toBe(0);
    expect(cleanField('energy', 5)).toBe(5);
    expect(cleanField('sleep', 421)).toBe(421);
    expect(cleanField('word', 'x'.repeat(50))).toBe(cleanWord('x'.repeat(50)));
  });
});

describe('the week in averages', () => {
  it('averages only the days that have each value', () => {
    const week = weekFeel(
      [log('2026-12-13', 4, 3, 420), log('2026-12-12', 2, 0, 480), log('2026-12-10', 0, 5, 0, 'busy'), log('2026-12-06', 1, 1, 300)],
      TODAY,
    );
    expect(week).toEqual({ days: 3, mood: 3, energy: 4, sleep: 450 });
  });

  it('is empty with nothing logged', () => {
    expect(weekFeel([], TODAY)).toEqual({ days: 0, mood: null, energy: null, sleep: null });
  });
});

describe('when the pet stays close', () => {
  it('follows the average of the last three moods, not one hard day', () => {
    expect(needsCompany([log('2026-12-13', 1), log('2026-12-12', 4), log('2026-12-11', 5)], TODAY)).toBe(false);
    expect(needsCompany([log('2026-12-13', 2), log('2026-12-12', 2), log('2026-12-11', 3)], TODAY)).toBe(false);
    expect(needsCompany([log('2026-12-13', 1), log('2026-12-12', 2), log('2026-12-10', 3)], TODAY)).toBe(true);
    expect(needsCompany([log('2026-12-13', 1)], TODAY)).toBe(true);
  });

  it('forgets moods older than a week', () => {
    expect(needsCompany([log('2026-12-01', 1), log('2026-12-02', 1)], TODAY)).toBe(false);
  });
});

describe('sleep from a health store', () => {
  const at = (day: string, hour: number, minute = 0) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1, hour, minute).getTime();
  };

  it('counts last night between 18:00 and 14:00', () => {
    const { from, to } = nightWindow(TODAY);
    expect(from).toBe(at('2026-12-12', 18));
    expect(to).toBe(at(TODAY, 14));
  });

  it('counts overlapping phone and watch data once', () => {
    const spans = [
      { start: at('2026-12-12', 23), end: at(TODAY, 6, 30), asleep: true },
      { start: at(TODAY, 0), end: at(TODAY, 7), asleep: true },
    ];
    expect(nightSleep(spans, TODAY)).toBe(480);
  });

  it('prefers time asleep over time in bed, and leaves out naps after 14:00', () => {
    const spans = [
      { start: at('2026-12-12', 22), end: at(TODAY, 7), asleep: false },
      { start: at('2026-12-12', 23), end: at(TODAY, 5), asleep: true },
      { start: at(TODAY, 15), end: at(TODAY, 16), asleep: true },
    ];
    expect(nightSleep(spans, TODAY)).toBe(360);
    expect(nightSleep([spans[0]!], TODAY)).toBe(540);
  });

  it('is 0 with nothing that night', () => {
    expect(nightSleep([], TODAY)).toBe(0);
    expect(nightSleep([{ start: at('2026-12-11', 23), end: at('2026-12-12', 7), asleep: true }], TODAY)).toBe(0);
  });
});
