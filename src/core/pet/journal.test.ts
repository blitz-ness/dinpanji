import { describe, expect, it } from 'vitest';

import { addDays, type DayKey } from '../dates';
import { buildLogs } from '../habits/log';
import { checkIn, habit, TODAY } from '../test/fixtures';
import { buildJournal, JOURNAL_LIMIT } from './journal';
import { activeDayKeys } from './pet';

function journalFor(days: DayKey[], h = habit({ identity: 'a reader' })) {
  const checkIns = days.map((d) => checkIn(d));
  return buildJournal([h], buildLogs(checkIns, []), activeDayKeys(checkIns), TODAY);
}

describe('buildJournal', () => {
  it('is empty before the first check-in', () => {
    expect(journalFor([])).toEqual([]);
  });

  it('records the day the pet was planted and hatched', () => {
    expect(journalFor([TODAY])).toEqual([
      { kind: 'stage', day: TODAY, stage: 'hatchling' },
      { kind: 'planted', day: TODAY },
    ]);
  });

  it('records each stage on the day its active day was reached, newest first', () => {
    const days = Array.from({ length: 21 }, (_, i) => addDays(TODAY, -20 + i));
    const journal = journalFor(days);
    const stages = journal.filter((e) => e.kind === 'stage');
    expect(stages).toEqual([
      { kind: 'stage', day: TODAY, stage: 'sprout' },
      { kind: 'stage', day: addDays(TODAY, -20), stage: 'hatchling' },
    ]);
    expect(journal).toContainEqual({ kind: 'trait', day: TODAY, trait: 'reader', second: false });
    expect(journal.at(-1)).toEqual({ kind: 'planted', day: addDays(TODAY, -20) });
  });

  it('welcomes you back after a nap, with how long you were away', () => {
    const journal = journalFor([addDays(TODAY, -10), addDays(TODAY, -5), TODAY]);
    expect(journal.filter((e) => e.kind === 'welcomeBack')).toEqual([
      { kind: 'welcomeBack', day: TODAY, away: 4 },
      { kind: 'welcomeBack', day: addDays(TODAY, -5), away: 4 },
    ]);
  });

  it('celebrates a habit taking root and growing strong, once each', () => {
    const h = habit({ startDay: addDays(TODAY, -60) });
    const days = Array.from({ length: 61 }, (_, i) => addDays(TODAY, -60 + i));
    const habitEntries = journalFor(days, h).filter((e) => e.kind === 'habit');
    expect(habitEntries.map((e) => e.kind === 'habit' && e.milestone)).toEqual(['strong', 'rooted']);
  });

  it('keeps at most the newest entries', () => {
    // One day in every five gives a welcome-back entry each time.
    const days = Array.from({ length: 100 }, (_, i) => addDays(TODAY, -495 + i * 5));
    const journal = journalFor(days, habit({ startDay: addDays(TODAY, -495) }));
    expect(journal).toHaveLength(JOURNAL_LIMIT);
    expect(journal[0]?.day).toBe(TODAY);
  });

  it('writes a page for each weekly review done by today', () => {
    const checkIns = [checkIn(addDays(TODAY, -8))];
    const journal = buildJournal([habit()], buildLogs(checkIns, []), activeDayKeys(checkIns), TODAY, [
      { weekStart: '2026-11-30', day: TODAY, oneThing: ' Finish the essay ', note: '' },
      { weekStart: '2026-12-07', day: addDays(TODAY, 3), oneThing: '', note: '' },
    ]);
    expect(journal[0]).toEqual({ kind: 'review', day: TODAY, weekStart: '2026-11-30', oneThing: 'Finish the essay' });
    expect(journal.filter((e) => e.kind === 'review')).toHaveLength(1);
  });
});
