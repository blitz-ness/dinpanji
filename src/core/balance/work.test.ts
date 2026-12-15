import { describe, expect, it } from 'vitest';

import {
  appKind,
  combineWork,
  defaultWorkHours,
  meetingBounds,
  meetingsByDay,
  normaliseMeetings,
  normaliseWorkHours,
  normaliseWorkUse,
  workUseByDay,
  workWindow,
  workWeek,
  hoursOn,
  normaliseExtraWork,
  savedWorkHours,
  stretchMinutes,
  withExtraWork,
  type AppKind,
  type CalendarEvent,
  type WorkHours,
} from './work';

const at = (day: string, h: number, m = 0) => {
  const [y, mo, d] = day.split('-').map(Number);
  return new Date(y!, mo! - 1, d!, h, m).getTime();
};
// 2026-12-14 is a Monday.
const MON = '2026-12-14';
const SAT = '2026-12-19';
const NINE_TO_FIVE: WorkHours = { start: 540, end: 1020, days: [1, 2, 3, 4, 5] };
const none = new Map<string, AppKind>();

describe('app kinds', () => {
  it('uses the person’s choice over the known list', () => {
    expect(appKind('com.Slack', none)).toBe('work');
    expect(appKind('com.whatsapp', none)).toBe('both');
    expect(appKind('com.whatsapp', new Map([['com.whatsapp', 'personal']]))).toBe('personal');
    expect(appKind('com.example.game', none)).toBeNull();
    expect(appKind('pc:slack', none)).toBe('work');
    expect(appKind('slack', none)).toBeNull();
  });
});

describe('working hours', () => {
  it('starts Sunday to Thursday where that is the usual week', () => {
    expect(defaultWorkHours('BD').days).toEqual([0, 1, 2, 3, 4]);
    expect(defaultWorkHours('GB').days).toEqual([1, 2, 3, 4, 5]);
    expect(defaultWorkHours(null).start).toBe(540);
  });

  it('repairs what it reads', () => {
    expect(normaliseWorkHours(JSON.stringify({ start: 480, end: 960, days: [0, 4, 4, 9] }))).toEqual({
      start: 480,
      end: 960,
      days: [0, 4],
    });
    expect(normaliseWorkHours('{bad')).toEqual(defaultWorkHours(null));
    expect(normaliseWorkHours(JSON.stringify({ start: 600, end: 600, days: [] }))).toEqual(defaultWorkHours(null));
  });

  it('has no window on a day off, and lets a night shift run past midnight', () => {
    expect(workWindow(SAT, NINE_TO_FIVE)).toBeNull();
    const night = workWindow(MON, { start: 22 * 60, end: 6 * 60, days: [1] })!;
    expect(night.start).toBe(at(MON, 22));
    expect(night.end).toBe(at('2026-12-15', 6));
  });

  it('keeps hours of its own for some weekdays', () => {
    const hours = normaliseWorkHours(
      JSON.stringify({
        start: 540,
        end: 1020,
        days: [1, 2, 3, 4, 5],
        perDay: { 5: { start: 540, end: 780 }, 2: { start: 1, end: 1 }, 9: { start: 0, end: 60 } },
      }),
    );
    expect(hours.perDay).toEqual({ 5: { start: 540, end: 780 } });
    expect(hoursOn('2026-12-18', hours)).toEqual({ start: 540, end: 780 });
    expect(hoursOn(MON, hours)).toEqual({ start: 540, end: 1020 });
    expect(workWindow('2026-12-18', hours)!.end).toBe(at('2026-12-18', 13));
  });

  it('counts emergency work on a day off as working time, without saving it in the hours', () => {
    const extra = normaliseExtraWork(SAT, { start: 600, end: 840 })!;
    expect(normaliseExtraWork(SAT, { start: 600, end: 600 })).toBeNull();
    expect(normaliseExtraWork('nope', { start: 600, end: 840 })).toBeNull();
    const hours = withExtraWork(NINE_TO_FIVE, [extra]);
    const w = workWindow(SAT, hours)!;
    expect(w.start).toBe(at(SAT, 10));
    expect(w.end).toBe(at(SAT, 14));
    expect(JSON.parse(savedWorkHours(hours))).toEqual(NINE_TO_FIVE);
    expect(stretchMinutes({ start: 22 * 60, end: 2 * 60 })).toBe(240);
  });

  it('counts days off given up to emergency work in the week', () => {
    const week = workWeek([], SAT, [
      { day: SAT, start: 600, end: 840 },
      { day: '2026-12-01', start: 600, end: 840 },
    ]);
    expect(week.daysOffWorked).toBe(1);
    expect(week.daysOffMinutes).toBe(240);
  });
});

describe('work apps', () => {
  it('splits work and mixed minutes, inside and outside hours', () => {
    const spans = [
      { app: 'com.Slack', start: at(MON, 10), end: at(MON, 11) },
      { app: 'com.Slack', start: at(MON, 21), end: at(MON, 21, 30) },
      { app: 'com.whatsapp', start: at(MON, 16, 30), end: at(MON, 17, 30) },
      { app: 'com.example.game', start: at(MON, 12), end: at(MON, 14) },
    ];
    const use = workUseByDay(spans, none, NINE_TO_FIVE, [MON]).get(MON)!;
    expect(use).toEqual({ work: 90, after: 30, mixed: 60, mixedAfter: 30, first: 600, last: 21 * 60 + 30 });
  });

  it('counts every work minute on a day off as outside hours', () => {
    const use = workUseByDay([{ app: 'com.Slack', start: at(SAT, 10), end: at(SAT, 10, 45) }], none, NINE_TO_FIVE, [SAT]).get(SAT)!;
    expect(use.work).toBe(45);
    expect(use.after).toBe(45);
  });

  it('counts the morning of a night shift as inside hours', () => {
    const hours: WorkHours = { start: 22 * 60, end: 6 * 60, days: [1] };
    const tue = '2026-12-15';
    const use = workUseByDay([{ app: 'com.Slack', start: at(tue, 5), end: at(tue, 7) }], none, hours, [tue]).get(tue)!;
    expect(use.work).toBe(120);
    expect(use.after).toBe(60);
  });

  it('reports nothing for a day with no work apps', () => {
    expect(workUseByDay([], none, NINE_TO_FIVE, [MON]).get(MON)).toEqual({
      work: 0,
      after: 0,
      mixed: 0,
      mixedAfter: 0,
      first: -1,
      last: -1,
    });
  });
});

describe('meetings', () => {
  const ev = (start: number, end: number, extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
    start,
    end,
    allDay: false,
    busy: true,
    ...extra,
  });

  it('adds up meetings, finds back-to-back runs and late ones', () => {
    const events = [
      ev(at(MON, 9), at(MON, 10)),
      ev(at(MON, 10, 5), at(MON, 11)),
      ev(at(MON, 10, 30), at(MON, 11)),
      ev(at(MON, 14), at(MON, 14, 30)),
      ev(at(MON, 18), at(MON, 19)),
      ev(at(MON, 0), at('2026-12-15', 0), { allDay: true }),
      ev(at(MON, 12), at(MON, 13), { busy: false }),
    ];
    expect(meetingsByDay(events, NINE_TO_FIVE, [MON]).get(MON)).toEqual({ minutes: 205, count: 5, chain: 120, after: 60 });
    expect(meetingBounds(events, MON)).toEqual({ first: 540, last: 19 * 60 });
  });

  it('skips long blocks that are not meetings', () => {
    expect(meetingsByDay([ev(at(MON, 8), at(MON, 18))], NINE_TO_FIVE, [MON]).get(MON)!.count).toBe(0);
  });
});

describe('stored rows', () => {
  it('repairs rows and keeps parts inside wholes', () => {
    expect(normaliseWorkUse(`phone-1|${MON}`, { work: 60, after: 90, mixed: 'x', first: 600, last: 2000 })).toEqual({
      device: 'phone-1',
      day: MON,
      work: 60,
      after: 60,
      mixed: 0,
      mixedAfter: 0,
      first: 600,
      last: -1,
    });
    expect(normaliseWorkUse('nobar', {})).toBeNull();
    expect(normaliseMeetings(`p|${MON}`, { minutes: 30, count: 2.5, chain: 45, after: 10 })).toMatchObject({
      minutes: 30,
      count: 0,
      chain: 30,
      after: 10,
    });
  });

  it('adds app minutes across devices and takes the larger calendar', () => {
    const days = combineWork(
      [
        { device: 'phone', day: MON, work: 60, after: 10, mixed: 30, mixedAfter: 0, first: 600, last: 700 },
        { device: 'pc', day: MON, work: 120, after: 20, mixed: 0, mixedAfter: 0, first: 540, last: 1100 },
      ],
      [
        { device: 'phone', day: MON, minutes: 90, count: 3, chain: 60, after: 0, first: 480, last: 900 },
        { device: 'tablet', day: MON, minutes: 60, count: 2, chain: 60, after: 0, first: 480, last: 900 },
        { device: 'phone', day: SAT, minutes: 0, count: 0, chain: 0, after: 0, first: -1, last: -1 },
      ],
    );
    expect(days).toHaveLength(2);
    expect(days[0]).toMatchObject({
      day: MON,
      work: 180,
      after: 30,
      mixed: 30,
      meetings: 90,
      meetingCount: 3,
      span: 1100 - 480,
      hasApps: true,
      hasCalendar: true,
    });
    expect(days[1]).toMatchObject({ day: SAT, hasApps: false, hasCalendar: true, span: 0 });
  });
});

describe('tracked apps', async () => {
  const { trackedApps, trackedComputerApps } = await import('./work');
  it('watches computer apps apart from phone apps', () => {
    const apps = trackedComputerApps(
      new Map<string, AppKind>([
        ['pc:slack', 'personal'],
        ['pc:figma', 'work'],
        ['com.acme.crm', 'work'],
      ]),
    );
    expect(apps).toContain('figma');
    expect(apps).toContain('zoom.us');
    expect(apps).not.toContain('slack');
    expect(apps).not.toContain('com.acme.crm');
  });
  it('watches known work apps and marked ones, never personal ones', () => {
    const apps = trackedApps(
      new Map<string, AppKind>([
        ['com.whatsapp', 'personal'],
        ['com.acme.crm', 'work'],
      ]),
    );
    expect(apps).toContain('com.Slack');
    expect(apps).toContain('com.acme.crm');
    expect(apps).not.toContain('com.whatsapp');
    expect(apps).not.toContain('com.discord');
    expect(apps).not.toContain('slack');
  });
});

describe('the week', async () => {
  const { workWeek } = await import('./work');
  it('adds up the last seven days and the meetings ahead', () => {
    const day = (d: string, meetings: number, work: number, span = 0) => ({
      day: d,
      work,
      after: 10,
      mixed: 0,
      mixedAfter: 0,
      span,
      meetings,
      meetingCount: 1,
      chain: 0,
      meetingsAfter: 5,
      hasApps: true,
      hasCalendar: true,
    });
    const week = workWeek(
      [
        day('2026-12-01', 999, 999),
        day('2026-12-10', 60, 120, 600),
        day(MON, 30, 0, 300),
        day('2026-12-20', 90, 0),
        day('2027-01-20', 500, 0),
      ],
      MON,
    );
    expect(week).toEqual({ days: 2, meetings: 90, apps: 120, after: 30, longest: 600, ahead: 90, daysOffWorked: 0, daysOffMinutes: 0 });
  });
});
