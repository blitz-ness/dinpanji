import { describe, expect, it } from 'vitest';

import { TODAY, checkIn, habit, rest } from '../test/fixtures';
import { CSV_COLUMNS, EXPORT_FORMAT, csvCell, exportCsv, exportFileName, exportJson, type ExportData } from './export';

const settings = { habitLimit: 3, petName: 'Mishu', petColor: 'moss', petHidden: false };

function data(overrides: Partial<ExportData> = {}): ExportData {
  return {
    habits: [],
    checkIns: [],
    rests: [],
    reviews: [],
    focusSessions: [],
    urges: [],
    dailies: [],
    dayLogs: [],
    lifeAreas: [],
    aims: [],
    habitAreas: [],
    planItems: [],
    moves: [],
    bodyRests: [],
    attention: [],
    distractions: [],
    reflections: [],
    undone: [],
    birthYear: 0,
    vo2Goal: 0,
    moneyMonths: [],
    books: [],
    highlights: [],
    readDays: [],
    pauses: [],
    people: [],
    contacts: [],
    notes: [],
    resets: [],
    settings,
    ...overrides,
  };
}

const meta = { exportedAt: '2026-12-12T10:00:00.000Z', appVersion: '0.1.0' };

describe('JSON export', () => {
  it('keeps everything, sorted, in a shape that names its format', () => {
    const water = habit({ id: 'h2', name: 'Water', kind: 'count', target: 8, unit: 'glasses' });
    const out = JSON.parse(
      exportJson(
        data({
          habits: [habit(), water],
          checkIns: [checkIn(TODAY, 1, { device: 'b' }), checkIn('2026-12-11'), checkIn(TODAY, 1, { device: 'a' })],
          rests: [rest(TODAY), rest('2026-12-10')],
          reviews: [
            { weekStart: '2026-12-06', day: TODAY, oneThing: 'Sleep early', note: '' },
            { weekStart: '2026-11-29', day: '2026-12-05', oneThing: '', note: 'ok' },
          ],
        }),
        meta,
      ),
    );
    expect(out.format).toBe(EXPORT_FORMAT);
    expect(out.version).toBe(1);
    expect(out.exportedAt).toBe(meta.exportedAt);
    expect(out.settings).toEqual(settings);
    expect(out.habits.map((h: { name: string }) => h.name)).toEqual(['Read', 'Water']);
    expect(out.checkIns.map((c: { day: string; device: string }) => `${c.day}/${c.device}`)).toEqual([
      '2026-12-11/a',
      `${TODAY}/a`,
      `${TODAY}/b`,
    ]);
    expect(out.restDays.map((r: { day: string }) => r.day)).toEqual(['2026-12-10', TODAY]);
    expect(out.reviews.map((r: { weekStart: string }) => r.weekStart)).toEqual(['2026-11-29', '2026-12-06']);
  });
});

describe('CSV export', () => {
  it('gives one row per habit and day, with totals from all devices', () => {
    const water = habit({ id: 'h2', name: 'Water', kind: 'count', target: 8, unit: 'glasses' });
    const csv = exportCsv(
      data({
        habits: [habit(), water],
        checkIns: [
          checkIn(TODAY, 5, { habitId: 'h2', device: 'a' }),
          checkIn(TODAY, 3, { habitId: 'h2', device: 'b' }),
          checkIn(TODAY),
          checkIn('2026-12-10', 0, { tiny: true }),
        ],
        rests: [rest('2026-12-11')],
      }),
    );
    expect(csv.split('\r\n')).toEqual([
      CSV_COLUMNS.join(','),
      '2026-12-10,Read,check,0,1,,yes,yes,no',
      '2026-12-11,Read,check,0,1,,no,no,yes',
      `${TODAY},Read,check,1,1,,no,yes,no`,
      `${TODAY},Water,count,8,8,glasses,no,yes,no`,
      '',
    ]);
  });

  it('leaves out habits without a name and habits with no days', () => {
    const csv = exportCsv(data({ habits: [habit({ id: 'h1', name: '' }), habit({ id: 'h3' })], checkIns: [checkIn(TODAY)] }));
    expect(csv).toBe(`${CSV_COLUMNS.join(',')}\r\n`);
  });

  it('quotes text that needs it and never lets a cell run as a formula', () => {
    expect(csvCell('Read, then write')).toBe('"Read, then write"');
    expect(csvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell('@sum')).toBe("'@sum");
    expect(csvCell('+1, ok')).toBe('"\'+1, ok"');
    expect(csvCell(2.5)).toBe('2.5');
    expect(csvCell(Number.NaN)).toBe('');
    expect(csvCell('বই পড়া')).toBe('বই পড়া');
  });
});

describe('file names', () => {
  it('use the day and the kind', () => {
    expect(exportFileName('json', TODAY)).toBe('sirel-2026-12-12.json');
    expect(exportFileName('csv', TODAY)).toBe('sirel-2026-12-12.csv');
  });
});
