import { describe, expect, it } from 'vitest';

import { addDays } from '../dates';
import { buildLogs } from '../habits/log';
import { checkIn, habit, TODAY } from '../test/fixtures';
import { activeDayKeys, homeItems, normalisePetColor, normalisePetName, petState } from './pet';

function stateFor(days: number, habits = [habit({ identity: 'a reader' }), habit({ id: 'h2', name: 'Run' })]) {
  const checkIns = Array.from({ length: days }, (_, i) => checkIn(addDays(TODAY, -i)));
  // The second habit gets fewer days, so it ranks second.
  for (let i = 0; i < Math.floor(days / 2); i++) checkIns.push(checkIn(addDays(TODAY, -i), 1, { habitId: 'h2' }));
  return petState(habits, buildLogs(checkIns, []), activeDayKeys(checkIns), TODAY, 12);
}

describe('petState', () => {
  it('takes traits from areas outside habits and stays calm on a planned rest day', () => {
    const checkIns = Array.from({ length: 30 }, (_, i) => checkIn(addDays(TODAY, -5 - i)));
    const habits = [habit({ identity: 'a reader' })];
    const plain = petState(habits, buildLogs(checkIns, []), activeDayKeys(checkIns), TODAY, 12);
    expect(plain.trait).toBe('reader');
    expect(plain.mood).toBe('napping');
    const rested = petState(
      habits,
      buildLogs(checkIns, []),
      activeDayKeys(checkIns),
      TODAY,
      12,
      new Map([['mover', 40]]),
      new Set([1, 2, 3, 4].map((n) => addDays(TODAY, -n))),
    );
    expect(rested.trait).toBe('mover');
    expect(rested.mood).toBe('waiting');
    expect(rested.activeDays).toBe(30);
  });

  it('shows no trait before the sprout stage', () => {
    const s = stateFor(10);
    expect(s.stage).toBe('hatchling');
    expect(s.trait).toBeNull();
    expect(s.mood).toBe('happy');
  });

  it('learns the leading trait as a sprout and a second one as an adult', () => {
    expect(stateFor(30)).toMatchObject({ stage: 'sprout', trait: 'reader', secondTrait: null });
    expect(stateFor(200)).toMatchObject({ stage: 'adult', trait: 'reader', secondTrait: 'mover' });
  });

  it('counts a tiny version as an active day', () => {
    const days = activeDayKeys([checkIn(TODAY, 0, { tiny: true }), checkIn(addDays(TODAY, -1), 0)]);
    expect([...days]).toEqual([TODAY]);
  });
});

describe('homeItems', () => {
  it('lists active habits and lights the ones done today', () => {
    const habits = [habit(), habit({ id: 'h2', name: 'Run', emoji: '🏃' }), habit({ id: 'h3', name: 'Old', archived: true })];
    const logs = buildLogs([checkIn(TODAY)], []);
    expect(homeItems(habits, logs, TODAY).map((i) => [i.habitId, i.doneToday])).toEqual([
      ['h1', true],
      ['h2', false],
    ]);
  });
});

describe('pet settings', () => {
  it('repairs bad colours and names', () => {
    expect(normalisePetColor('sky')).toBe('sky');
    expect(normalisePetColor('red')).toBe('moss');
    expect(normalisePetName('  Tuntuni   the  bird ')).toBe('Tuntuni the bird');
    expect(normalisePetName(42)).toBe('');
    expect(normalisePetName('x'.repeat(40))).toHaveLength(24);
  });
});
