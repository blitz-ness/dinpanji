import { describe, expect, it } from 'vitest';

import areasBn from '../../i18n/locales/areas.bn.json';
import areasEn from '../../i18n/locales/areas.en.json';
import { addDays } from '../dates';
import { buildLogs } from '../habits/log';
import { checkIn, habit, TODAY } from '../test/fixtures';
import { rankTraits, traitOf } from './traits';

describe('traitOf', () => {
  it('reads the identity first, in English or Bangla', () => {
    expect(traitOf({ identity: 'a reader', name: 'Run' })).toBe('reader');
    expect(traitOf({ identity: 'একজন পাঠক', name: '' })).toBe('reader');
    expect(traitOf({ identity: 'a runner', name: 'Read' })).toBe('mover');
    expect(traitOf({ identity: 'someone calm', name: '' })).toBe('calm');
  });

  it('gives every offered habit the same trait in both languages', () => {
    const offered = (a: typeof areasEn) => ({ ...a.templates, ...a.packs.habit });
    const traits = (a: typeof areasEn) =>
      Object.entries(offered(a)).flatMap(([id, h]) => (typeof h === 'object' && 'identity' in h ? [[id, traitOf(h)]] : []));
    expect(traits(areasBn as typeof areasEn)).toEqual(traits(areasEn));
    expect(traits(areasEn).length).toBeGreaterThan(20);
  });

  it('falls back to the name, then to explorer', () => {
    expect(traitOf({ identity: '', name: 'Meditate' })).toBe('calm');
    expect(traitOf({ identity: '', name: 'Drink water' })).toBe('carer');
    expect(traitOf({ identity: '', name: 'কোড লিখি' })).toBe('maker');
    expect(traitOf({ identity: 'a good person', name: 'Something' })).toBe('explorer');
  });
});

describe('rankTraits', () => {
  const read = habit({ id: 'read', name: 'Read', identity: 'a reader' });
  const run = habit({ id: 'run', name: 'Run', identity: 'a runner' });
  const logsFor = (days: Record<string, number>) => {
    const checkIns = Object.entries(days).flatMap(([id, n]) =>
      Array.from({ length: n }, (_, i) => checkIn(addDays(TODAY, -i), 1, { habitId: id })),
    );
    return buildLogs(checkIns, []);
  };

  it('ranks traits by done days', () => {
    const ranked = rankTraits([read, run], logsFor({ read: 3, run: 5 }), TODAY);
    expect(ranked).toEqual([
      { trait: 'mover', days: 5 },
      { trait: 'reader', days: 3 },
    ]);
  });

  it('only counts days up to the given day', () => {
    const ranked = rankTraits([read, run], logsFor({ read: 3, run: 5 }), addDays(TODAY, -3));
    expect(ranked).toEqual([{ trait: 'mover', days: 2 }]);
  });

  it('breaks ties by a fixed order and skips traits with no days', () => {
    expect(rankTraits([read, run], logsFor({ read: 2, run: 2 }), TODAY).map((t) => t.trait)).toEqual(['reader', 'mover']);
    expect(rankTraits([read, run], logsFor({}), TODAY)).toEqual([]);
  });
});
