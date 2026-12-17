import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { exportCsv, exportJson, type ExportData } from '../export/export';
import { TODAY, checkIn, habit, rest } from '../test/fixtures';
import { cleanCell, parseCsv } from './csv';
import { dayOrderOf, readDay } from './days';
import { filesFromBytes, MAX_FILE_BYTES } from './files';
import { readImportFiles } from './read';
import type { ImportPlan, ImportRead } from './types';

function plan(read: ImportRead): ImportPlan {
  if (!read.ok) throw new Error(`not read: ${read.problem}`);
  return read.plan;
}

function one(name: string, text: string): ImportPlan {
  return plan(readImportFiles([{ name, text }]));
}

/** Days as "habit day amount" lines, for short expectations. */
function days(p: ImportPlan): string[] {
  return p.days.map((d) => `${d.habit} ${d.day} ${d.amount}${d.tiny ? ' tiny' : ''}`);
}

describe('CSV reading', () => {
  it('reads quotes, doubled quotes, line breaks in quotes, CRLF and a byte-order mark', () => {
    expect(parseCsv('﻿a,"b, c","say ""hi"""\r\n"two\nlines",x,\r\n\r\n')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['two\nlines', 'x', ''],
    ]);
  });

  it('reads semicolon and tab separated files', () => {
    expect(parseCsv('date;habit\n2026-01-01;Read')).toEqual([
      ['date', 'habit'],
      ['2026-01-01', 'Read'],
    ]);
    expect(parseCsv('date\thabit\n2026-01-01\tRead\n')[1]).toEqual(['2026-01-01', 'Read']);
  });

  it("undoes the export's formula guard and trims spaces", () => {
    expect(cleanCell("'=SUM(A1)")).toBe('=SUM(A1)');
    expect(cleanCell("  Don't stop ")).toBe("Don't stop");
    expect(cleanCell(undefined)).toBe('');
  });
});

describe('dates', () => {
  it('reads ISO dates, dates with a time, compact dates and slashed dates', () => {
    expect(readDay('2026-03-04')).toBe('2026-03-04');
    expect(readDay('2026/3/4')).toBe('2026-03-04');
    expect(readDay('2026-03-04T23:10:00Z')).toBe('2026-03-04');
    expect(readDay('2026-03-04 08:00')).toBe('2026-03-04');
    expect(readDay('20260304')).toBe('2026-03-04');
    expect(readDay('03/04/2026', 'mdy')).toBe('2026-03-04');
    expect(readDay('03/04/2026', 'dmy')).toBe('2026-04-03');
    expect(readDay('2026-02-30')).toBeNull();
    expect(readDay('yesterday')).toBeNull();
  });

  it('decides day-first or month-first from the whole column', () => {
    expect(dayOrderOf(['03/04/2026', '25/04/2026'])).toBe('dmy');
    expect(dayOrderOf(['03/04/2026', '04/25/2026'])).toBe('mdy');
    expect(dayOrderOf(['03/04/2026'])).toBe('mdy');
  });
});

const settings = { habitLimit: 5, petName: 'Mishu', petColor: 'moss', petHidden: false };

function sample(): ExportData {
  return {
    habits: [
      habit({ name: 'Read', cue: 'after tea', emoji: '📚', tiny: 'one page' }),
      habit({ id: 'h2', name: 'Water', kind: 'count', target: 8, unit: 'glasses' }),
      habit({ id: 'h3', name: 'Walk', kind: 'minutes', target: 20, archived: true }),
    ],
    checkIns: [
      checkIn('2026-12-10', 1, { device: 'a' }),
      checkIn('2026-12-11', 0, { device: 'a', tiny: true }),
      checkIn('2026-12-11', 3, { habitId: 'h2', device: 'a' }),
      checkIn('2026-12-11', 5, { habitId: 'h2', device: 'b' }),
      checkIn('2026-12-12', 25, { habitId: 'h3' }),
    ],
    rests: [rest('2026-12-09')],
    reviews: [{ weekStart: '2026-12-06', day: TODAY, oneThing: 'Sleep early', note: 'calm week' }],
    focusSessions: [
      { id: 'a|1000', habitId: 'h3', day: '2026-12-12', start: 1000, minutes: 25, device: 'a' },
      { id: 'a|2000', habitId: '', day: '2026-12-12', start: 2000, minutes: 50, device: 'a' },
    ],
    urges: [
      { id: 'a|3000', habitId: 'h2', day: '2026-12-11', at: 3000, device: 'a', slipped: true, trigger: 'stress' },
      { id: 'a|4000', habitId: 'gone', day: '2026-12-11', at: 4000, device: 'a', slipped: false, trigger: '' },
    ],
    dailies: [{ day: '2026-12-12', text: 'Call the bank', frog: true, doneAt: 9000 }],
    dayLogs: [{ day: '2026-12-12', mood: 4, energy: 3, sleep: 450, word: 'calm' }],
    lifeAreas: [{ id: 'ar1', name: 'Health', emoji: '💪', order: 0 }],
    aims: [{ period: '2026-Q4', text: 'Walk daily', areaId: 'ar1', doneAt: 0 }],
    habitAreas: [
      { habitId: 'h3', areaId: 'ar1' },
      { habitId: 'gone', areaId: 'ar1' },
    ],
    planItems: [{ id: 'p1', text: 'Book the hall', day: '', start: -1, minutes: 30, deep: false, doneAt: 0, areaId: 'ar1', createdAt: 7 }],
    moves: [{ id: 'health|2026-12-12', day: '2026-12-12', kind: 'endurance', minutes: 40, at: 5 }],
    bodyRests: ['2026-12-10'],
    attention: [{ day: '2026-12-12', phoneLimit: 60, kept: 1, offlineStart: 1200, offlineMinutes: 60 }],
    distractions: [{ id: 'd1', day: '2026-12-12', at: 9, trigger: 'stuck', text: 'the report' }],
    reflections: [{ day: '2026-12-12', prompt: 3, text: 'A good walk' }],
    undone: [{ id: 'u1', text: 'Learn the violin', at: 2 }],
    birthYear: 1990,
    vo2Goal: 45,
    moneyMonths: [{ month: '2026-11', well: 'A course', regret: 'Takeaway', change: 'Cook more' }],
    books: [
      {
        id: 'b1',
        title: 'Deep Work',
        author: 'Cal Newport',
        status: 'done',
        startedOn: '2026-11-01',
        finishedOn: '2026-12-01',
        createdAt: 4,
      },
    ],
    highlights: [{ id: 'k1', bookId: 'b1', day: '2026-12-01', text: 'Depth is rare', note: 'Block mornings', areaId: 'f1' }],
    readDays: [{ bookId: 'b1', day: '2026-12-01' }],
    pauses: [{ id: 'z1', from: '2026-11-20', to: '2026-11-24', reason: 'travel', note: 'Sylhet' }],
    people: [{ id: 'pp1', name: 'Rahim', every: 14, close: true, note: '', since: '2026-11-01' }],
    contacts: [{ id: 'c1', personId: 'pp1', day: '2026-12-02', kind: 'met' }],
    notes: [
      { id: 'ikigai-love', kind: 'ikigai', day: '2026-12-01', text: 'Teaching', tag: 'love', done: false },
      { id: 'n2', kind: 'energy', day: '2026-12-02', text: 'Long walk', tag: 'give', done: false },
    ],
    resets: [{ id: 'r1', from: '2026-12-01', days: 7, stimuli: ['social', 'sweets'], barrier: 'App deleted', stopped: '' }],
    settings,
  };
}

describe("Dinpanji's own files", () => {
  it('reads back its JSON export with every detail, adding up devices', () => {
    const p = one('dinpanji.json', exportJson(sample(), { exportedAt: '', appVersion: '0.2.0' }));
    expect(p.source).toBe('dinpanji');
    expect(p.habits.map((h) => [h.name, h.kind, h.target, h.unit, h.archived])).toEqual([
      ['Read', 'check', 1, '', false],
      ['Water', 'count', 8, 'glasses', false],
      ['Walk', 'minutes', 20, '', true],
    ]);
    expect(p.habits[0]?.details).toMatchObject({ cue: 'after tea', emoji: '📚', tiny: 'one page' });
    expect(days(p)).toEqual(['Read 2026-12-10 1', 'Read 2026-12-11 0 tiny', 'Water 2026-12-11 8', 'Walk 2026-12-12 25']);
    expect(p.rests).toEqual([{ habit: 'Read', day: '2026-12-09' }]);
    expect(p.reviews).toEqual(sample().reviews);
    expect(p.focus).toEqual([
      { habit: 'Walk', day: '2026-12-12', start: 1000, minutes: 25, device: 'a' },
      { habit: '', day: '2026-12-12', start: 2000, minutes: 50, device: 'a' },
    ]);
    expect(p.dailies).toEqual([{ day: '2026-12-12', text: 'Call the bank', frog: true, doneAt: 9000 }]);
    expect(p.dayLogs).toEqual([{ day: '2026-12-12', mood: 4, energy: 3, sleep: 450, word: 'calm' }]);
    expect(p.lifeAreas).toEqual(sample().lifeAreas);
    expect(p.aims).toEqual(sample().aims);
    expect(p.habitAreas).toEqual([{ habit: 'Walk', areaId: 'ar1' }]);
    expect(p.planItems).toEqual(sample().planItems);
    expect(p.moves).toEqual(sample().moves);
    expect(p.bodyRests).toEqual(['2026-12-10']);
    expect([p.pauses, p.people, p.contacts]).toEqual([sample().pauses, sample().people, sample().contacts]);
    expect([p.notes, p.resets]).toEqual([sample().notes, sample().resets]);
    expect([p.moneyMonths, p.books, p.highlights, p.readDays]).toEqual([
      sample().moneyMonths,
      sample().books,
      sample().highlights,
      sample().readDays,
    ]);
    expect([p.attention, p.distractions, p.reflections, p.undone, p.birthYear]).toEqual([
      sample().attention,
      sample().distractions,
      sample().reflections,
      sample().undone,
      1990,
    ]);
    expect(p.urges).toEqual([{ habit: 'Water', day: '2026-12-11', at: 3000, device: 'a', slipped: true, trigger: 'stress' }]);
  });

  it('brings the VO2 max goal back, in range, and none from an older file', () => {
    const read = (extra: object) =>
      one(
        'x.json',
        JSON.stringify({ format: 'dinpanji-export', version: 1, habits: [{ id: 'w', name: 'Walk', kind: 'check' }], ...extra }),
      );
    expect(one('dinpanji.json', exportJson(sample(), { exportedAt: '', appVersion: '0.3.1' })).vo2Goal).toBe(45);
    expect([read({}).vo2Goal, read({ vo2Goal: 'fast' }).vo2Goal, read({ vo2Goal: 900 }).vo2Goal]).toEqual([0, 0, 85]);
  });

  it('carries the link to a replacement habit by name', () => {
    const habits = [
      { id: 'q', name: 'Scrolling', kind: 'avoid', insteadId: 'w' },
      { id: 'w', name: 'Walk', kind: 'check' },
      { id: 'z', name: 'Sweets', kind: 'avoid', insteadId: 'gone' },
    ];
    const p = one('x.json', JSON.stringify({ format: 'dinpanji-export', version: 1, habits }));
    expect(p.habits.map((h) => h.details?.insteadId)).toEqual(['Walk', undefined, undefined]);
  });

  it('refuses a JSON file from a newer version', () => {
    const newer = JSON.stringify({ format: 'dinpanji-export', version: 99, habits: [] });
    expect(readImportFiles([{ name: 'x.json', text: newer }])).toEqual({ ok: false, problem: 'newer' });
  });

  it('reads back its CSV export with kinds, targets and tiny check-ins', () => {
    const p = one('dinpanji.csv', `﻿${exportCsv(sample())}`);
    expect(p.source).toBe('dinpanji');
    expect(p.habits.map((h) => [h.name, h.kind, h.target, h.unit])).toEqual([
      ['Read', 'check', 1, ''],
      ['Water', 'count', 8, 'glasses'],
      ['Walk', 'minutes', 20, ''],
    ]);
    expect(days(p)).toEqual(['Read 2026-12-10 1', 'Read 2026-12-11 0 tiny', 'Water 2026-12-11 8', 'Walk 2026-12-12 25']);
    expect(p.rests).toEqual([{ habit: 'Read', day: '2026-12-09' }]);
  });
});

const LOOP_WIDE = [
  'Date,Floss,Water,Run,',
  '2026-12-12,2,0,3500,',
  '2026-12-11,1,2,0,',
  '2026-12-10,0,-1,5000,',
  '2026-12-09,3,2,2000,',
].join('\n');

describe('Loop Habit Tracker', () => {
  it('reads Checkmarks.csv: 2 is done, 1 is filled in by Loop, 3 is skipped, amounts in thousandths', () => {
    const p = one('Checkmarks.csv', LOOP_WIDE);
    expect(p.source).toBe('loop');
    expect(p.habits.map((h) => [h.name, h.kind, h.target])).toEqual([
      ['Floss', 'check', 1],
      ['Water', 'check', 1],
      ['Run', 'count', 4],
    ]);
    expect(days(p)).toEqual([
      'Water 2026-12-09 1',
      'Run 2026-12-09 2',
      'Run 2026-12-10 5',
      'Water 2026-12-11 1',
      'Floss 2026-12-12 1',
      'Run 2026-12-12 3.5',
    ]);
    expect(p.rests).toEqual([{ habit: 'Floss', day: '2026-12-09' }]);
  });

  it('reads the zip file once, using Habits.csv for units and targets and ignoring the per-habit copies', () => {
    const zip = zipSync({
      'Loop 2026-12-12/Habits.csv': strToU8(
        'Position,Name,Type,Question,Description,NumRepetitions,Interval,Color,Unit,Target Type,Target Value,Archived?\n' +
          '001,Floss,YES_NO,,,1,1,#fff,,,,false\n002,Water,YES_NO,,,1,1,#fff,,,,false\n003,Run,NUMERICAL,,,1,1,#fff,km,AT_LEAST,5,true\n',
      ),
      'Loop 2026-12-12/Checkmarks.csv': strToU8(LOOP_WIDE),
      'Loop 2026-12-12/Scores.csv': strToU8('Date,Floss,Water,Run,\n2026-12-12,0.5,0.4,0.3,\n'),
      'Loop 2026-12-12/001 Floss/Checkmarks.csv': strToU8('2026-12-12,2\n2026-12-10,2\n'),
      'Loop 2026-12-12/001 Floss/Scores.csv': strToU8('2026-12-12,0.5\n'),
      'Loop 2026-12-12/readme.txt': strToU8('hello'),
    });
    const files = filesFromBytes('loop.zip', zip);
    if (files === 'tooBig') throw new Error('too big');
    expect(files.map((f) => f.name)).not.toContain('Loop 2026-12-12/readme.txt');
    const p = plan(readImportFiles(files));
    expect(p.habits.find((h) => h.name === 'Run')).toMatchObject({ kind: 'count', target: 5, unit: 'km', archived: true });
    expect(days(p).filter((d) => d.startsWith('Floss'))).toEqual(['Floss 2026-12-12 1']);
  });

  it("reads the per-habit folders when there's no shared file", () => {
    const zip = zipSync({
      'Loop/001 Floss/Checkmarks.csv': strToU8('2026-12-12,2\n2026-12-11,0\n2026-12-10,2\n'),
      'Loop/002 Morning walk/Checkmarks.csv': strToU8('2026-12-12,2\n'),
    });
    const files = filesFromBytes('loop.zip', zip);
    if (files === 'tooBig') throw new Error('too big');
    const p = plan(readImportFiles(files));
    expect(p.source).toBe('loop');
    expect(days(p)).toEqual(['Floss 2026-12-10 1', 'Floss 2026-12-12 1', 'Morning walk 2026-12-12 1']);
  });

  it('says so when only scores were chosen', () => {
    expect(readImportFiles([{ name: 'Scores.csv', text: 'Date,Floss,\n2026-12-12,0.5,\n' }])).toEqual({ ok: false, problem: 'scores' });
  });
});

describe('Habitify', () => {
  it('reads its CSV: completed days, partial counts, skipped days and time units', () => {
    const csv = [
      'Habit,Date,Total log,Unit,Status,Habit ID',
      'Meditate,2026-12-10,600,sec,completed,a1',
      'Meditate,2026-12-11,1200,sec,completed,a1',
      'Water,2026-12-10,8,glasses,completed,a2',
      'Water,2026-12-11,5,glasses,failed,a2',
      'Water,2026-12-12,8,glasses,completed,a2',
      'Journal,2026-12-10,1,rep,completed,a3',
      'Journal,2026-12-11,0,rep,skipped,a3',
      'Journal,2026-12-12,0,rep,failed,a3',
    ].join('\n');
    const p = one('habitify.csv', csv);
    expect(p.source).toBe('habitify');
    expect(p.habits.map((h) => [h.name, h.kind, h.target, h.unit])).toEqual([
      ['Meditate', 'minutes', 15, ''],
      ['Water', 'count', 8, 'glasses'],
      ['Journal', 'check', 1, ''],
    ]);
    expect(days(p)).toEqual([
      'Meditate 2026-12-10 10',
      'Water 2026-12-10 8',
      'Journal 2026-12-10 1',
      'Meditate 2026-12-11 20',
      'Water 2026-12-11 5',
      'Water 2026-12-12 8',
    ]);
    expect(p.rests).toEqual([{ habit: 'Journal', day: '2026-12-11' }]);
  });
});

describe('any CSV or JSON', () => {
  it('reads a long table with a yes or no column and day-first dates', () => {
    const p = one('sheet.csv', 'Date,Habit,Done\n25/11/2026,Read,yes\n26/11/2026,Read,no\n02/12/2026,Stretch,✓\n,Read,yes\n');
    expect(days(p)).toEqual(['Read 2026-11-25 1', 'Stretch 2026-12-02 1']);
    expect(p.skippedRows).toBe(1);
  });

  it('reads a long table where every row is a day done, adding up repeats, with the usual day as the target', () => {
    const p = one('log.csv', 'day,name,amount\n2026-12-01,Push-ups,10\n2026-12-01,Push-ups,15\n2026-12-02,Push-ups,20\n');
    expect(p.habits).toEqual([{ name: 'Push-ups', kind: 'count', target: 23, unit: '', archived: false }]);
    expect(days(p)).toEqual(['Push-ups 2026-12-01 25', 'Push-ups 2026-12-02 20']);
  });

  it('reads a wide sheet with marks and numbers', () => {
    const p = one('tracker.csv', 'Date,Read,Water\n2026-12-01,x,6\n2026-12-02,,8\n2026-12-03,TRUE,\n');
    expect(p.source).toBe('csv');
    expect(p.habits.map((h) => [h.name, h.kind])).toEqual([
      ['Read', 'check'],
      ['Water', 'count'],
    ]);
    expect(days(p)).toEqual(['Read 2026-12-01 1', 'Water 2026-12-01 6', 'Water 2026-12-02 8', 'Read 2026-12-03 1']);
  });

  it('reads a list of habits in JSON, with days as text, objects or times', () => {
    const json = JSON.stringify({
      exported_at: '2026-12-12',
      habits: [
        {
          name: 'Read',
          records: [
            { day: '2026-12-01', done: true },
            { day: '2026-12-02', done: false },
          ],
        },
        {
          title: 'Run',
          unit: 'km',
          entries: [
            { date: '2026-12-01', value: 5 },
            { date: '2026-12-03', value: 3 },
          ],
        },
        { name: 'Floss', dates: ['2026-12-02', 'not a day'] },
        { name: 'Stretch', history: [{ timestamp: new Date(2026, 11, 4, 9).getTime() }] },
      ],
    });
    const p = one('backup.json', json);
    expect(p.source).toBe('json');
    expect(p.habits.map((h) => [h.name, h.kind, h.unit])).toEqual([
      ['Read', 'check', ''],
      ['Run', 'count', 'km'],
      ['Floss', 'check', ''],
      ['Stretch', 'check', ''],
    ]);
    expect(days(p)).toEqual(['Read 2026-12-01 1', 'Run 2026-12-01 5', 'Floss 2026-12-02 1', 'Run 2026-12-03 3', 'Stretch 2026-12-04 1']);
    expect(p.skippedRows).toBe(1);
  });

  it('says a file is unknown when it has no habit data', () => {
    expect(readImportFiles([{ name: 'a.csv', text: 'name,age\nA,3\n' }])).toEqual({ ok: false, problem: 'unknown' });
    expect(readImportFiles([{ name: 'a.json', text: '{"hello": 1}' }])).toEqual({ ok: false, problem: 'unknown' });
    expect(readImportFiles([{ name: 'a.json', text: '{not json' }])).toEqual({ ok: false, problem: 'unknown' });
    expect(readImportFiles([])).toEqual({ ok: false, problem: 'unknown' });
  });

  it('refuses a file over the size limit before reading it', () => {
    expect(filesFromBytes('big.csv', new Uint8Array(MAX_FILE_BYTES + 1))).toBe('tooBig');
  });
});
