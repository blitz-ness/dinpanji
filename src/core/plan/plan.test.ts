import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  bestFocusHour,
  blockFor,
  clashes,
  cleanCap,
  cleanItemMinutes,
  cleanStart,
  dayList,
  DEFAULT_CAP_MINUTES,
  FIRST_START,
  freeStart,
  inboxOf,
  LAST_START,
  leftovers,
  normalisePlanItem,
  oneBlockId,
  quadrantOf,
  workload,
  type PlanItem,
} from './plan';

const TODAY = '2026-12-13';
let n = 0;
function item(extra: Partial<PlanItem> = {}): PlanItem {
  n += 1;
  return { id: `i${n}`, text: `Task ${n}`, day: TODAY, start: -1, minutes: 30, deep: false, doneAt: 0, areaId: '', createdAt: n, ...extra };
}

describe('cleaning', () => {
  it('reads rows and repairs bad cells', () => {
    expect(normalisePlanItem('a', { text: '  Call  Rafi ', day: 'soon', start: 547, minutes: 2, deep: 'yes', doneAt: -1 })).toEqual({
      id: 'a',
      text: 'Call Rafi',
      day: '',
      start: 540,
      minutes: 5,
      deep: false,
      doneAt: 0,
      areaId: '',
      createdAt: 0,
    });
    expect(normalisePlanItem('a', { text: ' ' })).toBeNull();
    expect(cleanStart(-5)).toBe(-1);
    expect(cleanStart(60)).toBe(FIRST_START);
    expect(cleanStart(5000)).toBe(LAST_START);
    expect(cleanItemMinutes(1000)).toBe(480);
    expect(cleanCap('x')).toBe(DEFAULT_CAP_MINUTES);
    expect(cleanCap(10)).toBe(60);
  });

  it('keeps every start on a quarter hour in range', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3000 }), (v) => {
        const s = cleanStart(v);
        expect(s % 15).toBe(0);
        expect(s >= FIRST_START && s <= LAST_START).toBe(true);
      }),
    );
  });
});

describe('lists', () => {
  it('sorts the inbox and the day', () => {
    const a = item({ day: '', createdAt: 5 });
    const b = item({ day: '', createdAt: 2 });
    const done = item({ day: '', doneAt: 1 });
    expect(inboxOf([a, b, done]).map((i) => i.id)).toEqual([b.id, a.id]);
    const loose = item({ createdAt: 1 });
    const late = item({ start: 900 });
    const early = item({ start: 540 });
    expect(dayList([loose, late, early, a], TODAY).map((i) => i.id)).toEqual([early.id, late.id, loose.id]);
  });

  it('offers last week’s unfinished tasks', () => {
    const old = item({ day: '2026-12-01' });
    const yesterday = item({ day: '2026-12-12' });
    const done = item({ day: '2026-12-12', doneAt: 3 });
    expect(leftovers([old, yesterday, done, item()], TODAY).map((i) => i.id)).toEqual([yesterday.id]);
  });

  it('adds up the day and warns past the cap', () => {
    const list = [item({ minutes: 120 }), item({ minutes: 200, doneAt: 1 }), item({ minutes: 60, day: '' })];
    expect(workload(list, TODAY, 360)).toEqual({ planned: 320, open: 120, over: false });
    expect(workload(list, TODAY, 300).over).toBe(true);
  });

  it('finds overlapping blocks and a free start', () => {
    const a = item({ start: 540, minutes: 90 });
    const b = item({ start: 600, minutes: 30 });
    const c = item({ start: 630, minutes: 30 });
    expect([...clashes([a, b, c])].sort()).toEqual([a.id, b.id].sort());
    expect(freeStart([a, b, c], 540, 60)).toBe(660);
    expect(freeStart([], 547, 60)).toBe(540);
  });
});

describe('the important and urgent grid', () => {
  it('names the square, and none for a task never sorted', () => {
    expect(quadrantOf(item())).toBeNull();
    expect(quadrantOf(item({ important: true, urgent: true }))).toBe('first');
    expect(quadrantOf(item({ important: true }))).toBe('plan');
    expect(quadrantOf(item({ urgent: true }))).toBe('short');
    expect(quadrantOf(item({ urgent: false, important: false }))).toBe('drop');
  });

  it('puts what matters first, after the timed blocks', () => {
    const drop = item({ urgent: false, important: false });
    const unsorted = item();
    const plan = item({ important: true });
    const first = item({ important: true, urgent: true });
    const timed = item({ start: 900 });
    expect(dayList([drop, unsorted, plan, first, timed], TODAY)).toEqual([timed, first, plan, unsorted, drop]);
  });
});

describe('blockFor', () => {
  const one = { day: TODAY, text: 'Write', frog: false, doneAt: 0 };

  it('takes the best hour, or the next free time once that has passed', () => {
    expect(blockFor(one, [], 9, 400)).toBe(540);
    expect(blockFor(one, [], 9, 601)).toBe(615);
    expect(blockFor(one, [item({ start: 540, minutes: 60 })], 9, 400)).toBe(600);
  });

  it('offers nothing when there is no one thing, it is done, it has a block or the day is over', () => {
    expect(blockFor(null, [], 9, 400)).toBeNull();
    expect(blockFor({ ...one, doneAt: 1 }, [], 9, 400)).toBeNull();
    expect(blockFor(one, [item({ id: oneBlockId(TODAY), day: '2026-12-14' })], 9, 400)).toBeNull();
    expect(blockFor(one, [], 9, 1380)).toBeNull();
    expect(blockFor(one, [item({ start: 1290, minutes: 75 })], 9, 1290)).toBeNull();
  });
});

describe('bestFocusHour', () => {
  const hourOf = (ms: number) => ms;
  const s = (start: number, minutes: number, day = TODAY) => ({ id: `${start}`, habitId: '', day, start, minutes, device: 'd' });

  it('needs five recent sessions', () => {
    expect(bestFocusHour([s(9, 50), s(9, 50), s(14, 25), s(14, 25)], TODAY, hourOf)).toBeNull();
  });

  it('picks the hour with the most focus minutes', () => {
    const list = [s(9, 50), s(9, 50), s(14, 25), s(14, 25), s(14, 25), s(20, 200, '2026-10-01')];
    expect(bestFocusHour(list, TODAY, hourOf)).toBe(9);
  });
});
