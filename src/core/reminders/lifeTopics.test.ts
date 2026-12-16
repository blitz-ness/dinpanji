import { describe, expect, it } from 'vitest';

import { LIFE_KEYS, type LifeKey } from './life';
import { busyOn, lifeTopics, type LifeFacts } from './lifeTopics';

const DAY = '2026-12-17';
const none: LifeFacts = {
  dayLogs: [],
  plan: [],
  moves: [],
  restDays: new Set(),
  attention: [],
  readDays: [],
  people: [],
  contacts: [],
  reflections: [],
  months: [],
  aims: [],
  checks: [],
};
const look = (facts: Partial<LifeFacts>, key: LifeKey, day = DAY) => {
  const topic = lifeTopics({ ...none, ...facts }).find((t) => t.key === key)!;
  return { due: topic.due(day), done: topic.done(day) };
};

describe('lifeTopics', () => {
  it('has one for every question', () => {
    expect(
      lifeTopics(none)
        .map((t) => t.key)
        .sort(),
    ).toEqual([...LIFE_KEYS].sort());
  });

  it('is never both due and done', () => {
    for (const t of lifeTopics(none)) for (const d of [DAY, '2026-12-31', '2027-01-03']) expect(t.due(d) && t.done(d)).toBe(false);
  });

  it('asks how phone time went only once a limit is set', () => {
    const row = { day: DAY, phoneLimit: 0, kept: 0 as const, offlineStart: -1, offlineMinutes: 0 };
    expect(look({ attention: [row] }, 'attention')).toEqual({ due: false, done: false });
    expect(look({ attention: [row] }, 'intention').due).toBe(true);
    const set = { ...row, phoneLimit: 120 };
    expect(look({ attention: [set] }, 'attention').due).toBe(true);
    expect(look({ attention: [set] }, 'intention')).toEqual({ due: false, done: true });
    expect(look({ attention: [{ ...set, kept: 2 }] }, 'attention')).toEqual({ due: false, done: true });
  });

  it('leaves exercise alone on a planned rest day', () => {
    expect(look({}, 'body').due).toBe(true);
    expect(look({ restDays: new Set([DAY]) }, 'body').due).toBe(false);
  });

  it('asks about people only when someone has gone quiet', () => {
    const person = { id: 'a', name: 'A', every: 7 as const, close: false, note: '', since: '2026-12-01' };
    expect(look({}, 'people').due).toBe(false);
    expect(look({ people: [person] }, 'people').due).toBe(true);
    const contacts = [{ id: 'c', personId: 'a', day: DAY, kind: 'talked' as const }];
    expect(look({ people: [person], contacts }, 'people')).toEqual({ due: false, done: true });
  });

  it('asks about money only around the turn of the month', () => {
    expect(look({}, 'money')).toEqual({ due: false, done: false });
    expect(look({}, 'money', '2026-12-31').due).toBe(true);
    const months = [{ month: '2026-12', well: 'x', regret: '', change: '' }];
    expect(look({ months: months as never }, 'money', '2026-12-31')).toEqual({ due: false, done: true });
  });

  it('asks for an aim once a quarter', () => {
    expect(look({}, 'compass').due).toBe(true);
    const aims = [{ period: '2026-Q4', text: 'x', areaId: '', doneAt: 0 }];
    expect(look({ aims }, 'compass').due).toBe(false);
    expect(look({ aims }, 'compass', '2027-01-02').due).toBe(true);
  });
});

describe('busyOn', () => {
  it('cuts a stretch at midnight', () => {
    const span = { start: new Date(2026, 11, 17, 23, 0).getTime(), end: new Date(2026, 11, 18, 1, 30).getTime() };
    expect(busyOn([span], DAY)).toEqual([{ start: 1380, end: 1440 }]);
    expect(busyOn([span], '2026-12-18')).toEqual([{ start: 0, end: 90 }]);
    expect(busyOn([span], '2026-12-19')).toEqual([]);
  });
});
