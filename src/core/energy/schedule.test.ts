import { describe, expect, it } from 'vitest';

import { DEFAULT_PERSONA } from '../persona/persona';
import { awakeMinutes, dayFromProfile, DEFAULT_DAY, energyAt, energySchedule } from './schedule';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;

describe('energySchedule', () => {
  it('lays out a usual day from waking at 06:30 to bed at 23:00', () => {
    const s = energySchedule(h(6, 30), h(23));
    expect(s.map((w) => [w.phase, w.start, w.end])).toEqual([
      ['groggy', h(6, 30), h(8)],
      ['peak', h(8), h(13)],
      ['dip', h(13), h(16)],
      ['second', h(16), h(19, 30)],
      ['steady', h(19, 30), h(22)],
      ['windDown', h(22), h(23)],
    ]);
  });

  it('runs past midnight for a late sleeper', () => {
    const s = energySchedule(h(10), h(2));
    expect(s[s.length - 1]).toEqual({ phase: 'windDown', start: h(25), end: h(26) });
  });

  it('drops phases that a short day has no room for', () => {
    const s = energySchedule(h(7), h(15));
    expect(s.map((w) => w.phase)).toEqual(['groggy', 'peak', 'dip', 'windDown']);
    expect(s[2]!.end).toBe(s[3]!.start);
  });

  it('treats a very short or zero day sensibly', () => {
    expect(awakeMinutes(h(7), h(9))).toBe(h(8));
    expect(awakeMinutes(h(7), h(7))).toBe(1440);
  });
});

describe('energyAt', () => {
  const s = energySchedule(h(6, 30), h(23));

  it('finds the phase now and the next one', () => {
    const now = energyAt(s, h(14));
    expect(now.current?.phase).toBe('dip');
    expect(now.next.phase).toBe('second');
    expect(now.through).toBeCloseTo((14 - 6.5) / 16.5);
  });

  it('says nothing is current while asleep, with waking next', () => {
    const now = energyAt(s, h(3));
    expect(now.current).toBeNull();
    expect(now.next.phase).toBe('groggy');
  });

  it('handles the hour after midnight for a late sleeper', () => {
    const late = energySchedule(h(10), h(2));
    expect(energyAt(late, h(1, 30)).current?.phase).toBe('windDown');
    expect(energyAt(late, h(9)).current).toBeNull();
  });
});

describe('dayFromProfile', () => {
  it('reads wake and bed times from the saved profile', () => {
    expect(dayFromProfile(JSON.stringify({ wake: '07:15', sleep: '00:30' }))).toEqual({ wake: 435, sleep: 30 });
  });
  it('falls back per field and is null with no profile', () => {
    expect(dayFromProfile(JSON.stringify({ wake: 'soon' }))).toEqual(DEFAULT_DAY);
    expect(dayFromProfile('')).toBeNull();
    expect(dayFromProfile('{oops')).toBeNull();
  });
});

it('the default day matches the default profile', () => {
  expect(dayFromProfile(JSON.stringify({ wake: DEFAULT_PERSONA.wake, sleep: DEFAULT_PERSONA.sleep }))).toEqual(DEFAULT_DAY);
});
