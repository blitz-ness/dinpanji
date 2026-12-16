import { describe, expect, it } from 'vitest';

import type { TodayItem, TodayView } from '../habits/today';
import type { TimeOfDay } from '../habits/types';
import { addReward, dayLeft, MAX_REWARDS, neighbour, nextUp, onPlanet, parseRewards, partOfDay, putOff, rewardFor, timeOrder } from './now';

function item(id: string, done = false, rest = false): TodayItem {
  return { habit: { id } as TodayItem['habit'], total: null, completion: done ? 1 : 0, done, rest, period: null, missedLast: false };
}

function view(sections: [TimeOfDay, TodayItem[]][]): TodayView {
  return { sections: sections.map(([timeOfDay, items]) => ({ timeOfDay, items })), later: [], doneCount: 0, dueCount: 0 };
}

describe('timeOrder', () => {
  it('starts with now, then what was missed, then anytime, then later', () => {
    expect(partOfDay(9)).toBe('morning');
    expect(timeOrder(9)).toEqual(['morning', 'anytime', 'afternoon', 'evening']);
    expect(timeOrder(14)).toEqual(['afternoon', 'morning', 'anytime', 'evening']);
    expect(timeOrder(21)).toEqual(['evening', 'afternoon', 'morning', 'anytime']);
  });
});

describe('nextUp', () => {
  const v = view([
    ['morning', [item('walk', true), item('water')]],
    ['afternoon', [item('read')]],
    ['evening', [item('journal')]],
    ['anytime', [item('stretch'), item('call', false, true)]],
  ]);

  it('offers one open habit for this part of the day and counts the rest', () => {
    expect(nextUp(v, 15, [])).toMatchObject({ item: { habit: { id: 'read' } }, open: 5 - 1 });
    expect(nextUp(v, 8, [])?.item.habit.id).toBe('water');
  });

  it('cycles through habits put off with not now', () => {
    let skipped: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      const next = nextUp(v, 15, skipped)!;
      seen.push(next.item.habit.id);
      skipped = putOff(skipped, next.item.habit.id);
    }
    expect(seen).toEqual(['read', 'water', 'stretch', 'journal', 'read']);
  });

  it('is empty once everything is done or resting', () => {
    expect(nextUp(view([['anytime', [item('a', true), item('b', false, true)]]]), 10, [])).toBeNull();
  });
});

describe('the habit on the planet', () => {
  const at = (done: string[]) =>
    view([
      ['morning', [item('walk', done.includes('walk')), item('water', done.includes('water'))]],
      ['evening', [item('journal', done.includes('journal')), item('off', false, true)]],
    ]);
  const id = (done: string[], picked: string | null) => onPlanet(at(done), 20, picked)?.item.habit.id;

  it('is the one for now until the person turns to another', () => {
    expect(id([], null)).toBe('journal');
    expect(id([], 'walk')).toBe('walk');
    expect(id([], 'gone')).toBe('journal');
    expect(onPlanet(at(['walk']), 20, 'water')?.open).toBe(2);
  });

  it('moves on from a finished one to the next in the day, round the end', () => {
    expect(id(['walk'], 'walk')).toBe('water');
    expect(id(['walk', 'journal'], 'journal')).toBe('water');
    expect(id(['walk', 'water', 'journal'], 'walk')).toBeUndefined();
  });

  it('steps both ways over finished and resting ones', () => {
    expect(neighbour(at(['water']), 'walk', 1)).toBe('journal');
    expect(neighbour(at(['water']), 'journal', 1)).toBe('walk');
    expect(neighbour(at([]), 'walk', -1)).toBe('journal');
    expect(neighbour(at([]), 'off', 1)).toBe('off');
  });
});

describe('rewards', () => {
  it('reads only clean, unique text and caps the menu', () => {
    expect(parseRewards(undefined)).toEqual([]);
    expect(parseRewards('{')).toEqual([]);
    expect(parseRewards(JSON.stringify([' tea ', 'tea', '', 3, 'a song']))).toEqual(['tea', 'a song']);
    const many = Array.from({ length: 12 }, (_, i) => `r${i}`);
    expect(parseRewards(JSON.stringify(many))).toHaveLength(MAX_REWARDS);
  });

  it('adds only new rewards while there is room', () => {
    expect(addReward(['tea'], ' tea ')).toEqual(['tea']);
    expect(addReward(['tea'], 'walk')).toEqual(['tea', 'walk']);
    const full = Array.from({ length: MAX_REWARDS }, (_, i) => `r${i}`);
    expect(addReward(full, 'more')).toEqual(full);
  });

  it('keeps the same reward for a habit through the day', () => {
    expect(rewardFor([], 'a', '2026-12-13')).toBeNull();
    const r = ['tea', 'walk', 'song'];
    expect(rewardFor(r, 'a', '2026-12-13')).toBe(rewardFor(r, 'a', '2026-12-13'));
    expect(r).toContain(rewardFor(r, 'b', '2026-12-14'));
  });
});

describe('dayLeft', () => {
  const h = (hours: number, minutes = 0) => hours * 60 + minutes;
  it('counts down to bedtime', () => {
    expect(dayLeft(h(17), h(7), h(23))).toEqual({ minutes: h(6), share: 6 / 16 });
  });
  it('handles a bedtime after midnight', () => {
    expect(dayLeft(h(0, 30), h(8), h(1))).toEqual({ minutes: 30, share: 30 / h(17) });
  });
  it('is null outside the waking day', () => {
    expect(dayLeft(h(3), h(7), h(23))).toBeNull();
    expect(dayLeft(h(23, 30), h(7), h(23))).toBeNull();
  });
});
