/**
 * Work load, read without anyone typing it in. Three sources feed it, each
 * opt-in and each kept to daily totals:
 *
 * - The phone's calendar: how many minutes of meetings each day, how many
 *   came back to back, and how much fell outside working hours. Titles,
 *   places and guests are never read into the store.
 * - Minutes in apps the person marks as work (Slack, Teams, Outlook...) from
 *   Android's usage access.
 * - The same from the computer companion, for apps marked as work there.
 *
 * Nothing here reads a message. An app is "work", "personal" or "both"
 * (WhatsApp is often both), and minutes in "both" apps are kept apart so the
 * model can weigh them less.
 */
import { addDays, isDayKey, weekday, type DayKey } from '../dates';
import { coveredMinutes, type TimeSpan } from '../health/health';

export type AppKind = 'work' | 'both' | 'personal';
export const APP_KINDS: AppKind[] = ['work', 'both', 'personal'];

/** Android apps most people would mark as work, or as both, so the list starts mostly right. */
export const KNOWN_PHONE_APPS: Record<string, AppKind> = {
  'com.Slack': 'work',
  'com.microsoft.teams': 'work',
  'com.microsoft.office.outlook': 'work',
  'com.google.android.gm': 'both',
  'us.zoom.videomeetings': 'work',
  'com.google.android.apps.meetings': 'work',
  'com.google.android.apps.docs': 'work',
  'com.google.android.apps.docs.editors.docs': 'work',
  'com.google.android.apps.docs.editors.sheets': 'work',
  'com.google.android.apps.docs.editors.slides': 'work',
  'com.google.android.calendar': 'work',
  'com.atlassian.android.jira.core': 'work',
  'com.notion.id': 'work',
  'com.linkedin.android': 'both',
  'com.whatsapp': 'both',
  'com.whatsapp.w4b': 'work',
  'org.telegram.messenger': 'both',
  'com.discord': 'personal',
};

/**
 * The same for computers, by the name the companion reports: the program's
 * file name on Windows, the app's name on a Mac and the window class on
 * Linux, all in lower case.
 */
export const KNOWN_COMPUTER_APPS: Record<string, AppKind> = {
  slack: 'work',
  'microsoft teams': 'work',
  'ms-teams': 'work',
  teams: 'work',
  'teams-for-linux': 'work',
  outlook: 'work',
  olk: 'work',
  'microsoft outlook': 'work',
  zoom: 'work',
  'zoom.us': 'work',
  'zoom workplace': 'work',
  code: 'work',
  'visual studio code': 'work',
  excel: 'work',
  'microsoft excel': 'work',
  winword: 'work',
  'microsoft word': 'work',
  powerpnt: 'work',
  'microsoft powerpoint': 'work',
  thunderbird: 'both',
  whatsapp: 'both',
  telegram: 'both',
  'telegram desktop': 'both',
  telegramdesktop: 'both',
};

/** Computer apps are stored with this mark in front, so they never mix with phone apps. */
export const COMPUTER_PREFIX = 'pc:';

export function computerAppId(name: string): string {
  return COMPUTER_PREFIX + name.trim().toLowerCase();
}

/** The kind an app starts as: what the person chose, else the known lists, else not counted. */
export function appKind(app: string, chosen: ReadonlyMap<string, AppKind>): AppKind | null {
  const mine = chosen.get(app);
  if (mine) return mine;
  if (app.startsWith(COMPUTER_PREFIX)) return KNOWN_COMPUTER_APPS[app.slice(COMPUTER_PREFIX.length)] ?? null;
  return KNOWN_PHONE_APPS[app] ?? null;
}

export function isAppKind(value: unknown): value is AppKind {
  return value === 'work' || value === 'both' || value === 'personal';
}

/** Minutes after midnight a working day starts and ends; an end before the start runs past midnight. */
export interface DayHours {
  start: number;
  end: number;
}

export interface WorkHours extends DayHours {
  /** Minutes after midnight the working day starts and ends, e.g. 540 and 1020 for 9 to 5. */
  start: number;
  end: number;
  /** Working days, 0 = Sunday ... 6 = Saturday. */
  days: number[];
  /** Hours for weekdays that differ from the usual, by weekday. Saved with the hours. */
  perDay?: Partial<Record<number, DayHours>>;
  /**
   * Emergency work on days off, by day. Never saved in the hours: each is a
   * row of its own (see normaliseExtraWork), joined in with withExtraWork.
   */
  extra?: Partial<Record<DayKey, DayHours>>;
}

export const DEFAULT_WORK_HOURS: WorkHours = { start: 9 * 60, end: 17 * 60, days: [1, 2, 3, 4, 5] };

/** Regions whose usual working week runs Sunday to Thursday. */
const SUNDAY_WEEK = new Set(['BD', 'SA', 'AE', 'KW', 'QA', 'OM', 'BH', 'JO', 'EG', 'IL', 'IQ', 'DZ', 'LY', 'YE']);

/** The working week most people in a region keep, as a starting point. */
export function defaultWorkHours(region: string | null | undefined): WorkHours {
  if (region && SUNDAY_WEEK.has(region.toUpperCase())) return { ...DEFAULT_WORK_HOURS, days: [0, 1, 2, 3, 4] };
  return { ...DEFAULT_WORK_HOURS, days: [...DEFAULT_WORK_HOURS.days] };
}

const DAY_MINUTES = 24 * 60;
const MINUTE = 60_000;

/** Reads stored working hours, repairing what it can; a night shift (end before start) runs past midnight. */
export function normaliseWorkHours(value: unknown): WorkHours {
  if (typeof value !== 'string') return defaultWorkHours(null);
  try {
    const raw = JSON.parse(value) as Partial<WorkHours>;
    const ok = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < DAY_MINUTES;
    if (!ok(raw.start) || !ok(raw.end) || raw.start === raw.end || !Array.isArray(raw.days)) return defaultWorkHours(null);
    const days = [...new Set(raw.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    const hours: WorkHours = { start: raw.start, end: raw.end, days };
    if (raw.perDay && typeof raw.perDay === 'object') {
      const perDay: Partial<Record<number, DayHours>> = {};
      for (const [k, v] of Object.entries(raw.perDay as Record<string, unknown>)) {
        const d = Number(k);
        const h = dayHours(v);
        if (Number.isInteger(d) && d >= 0 && d <= 6 && h) perDay[d] = h;
      }
      if (Object.keys(perDay).length > 0) hours.perDay = perDay;
    }
    return hours;
  } catch {
    return defaultWorkHours(null);
  }
}

function validMinute(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < DAY_MINUTES;
}

/** A start and end that make a working day, or null. */
export function dayHours(value: unknown): DayHours | null {
  if (!value || typeof value !== 'object') return null;
  const { start, end } = value as Record<string, unknown>;
  return validMinute(start) && validMinute(end) && start !== end ? { start, end } : null;
}

/** The hours as they are saved: the emergency days stay in their own rows. */
export function savedWorkHours(hours: WorkHours): string {
  const { extra: _extra, ...saved } = hours;
  return JSON.stringify(saved);
}

/** One logged stretch of emergency work on a day off. */
export interface ExtraWork extends DayHours {
  day: DayKey;
}

/** How long emergency days are kept. */
export const EXTRA_WORK_KEEP_DAYS = 120;

export function normaliseExtraWork(day: string, row: Record<string, unknown>): ExtraWork | null {
  if (!isDayKey(day)) return null;
  const h = dayHours(row);
  return h ? { day, ...h } : null;
}

export function tableToExtraWork(table: Record<string, Record<string, unknown>>): ExtraWork[] {
  const out: ExtraWork[] = [];
  for (const [day, row] of Object.entries(table)) {
    const e = normaliseExtraWork(day, row);
    if (e) out.push(e);
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** The hours with emergency days joined in, so they count as working time rather than evenings. */
export function withExtraWork(hours: WorkHours, extras: readonly ExtraWork[]): WorkHours {
  if (extras.length === 0) return hours;
  const extra: Partial<Record<DayKey, DayHours>> = {};
  for (const e of extras) extra[e.day] = { start: e.start, end: e.end };
  return { ...hours, extra };
}

/** True for a day the usual week has off. */
export function isDayOff(day: DayKey, hours: WorkHours): boolean {
  return !hours.days.includes(weekday(day));
}

/** The hours that apply on `day`: an emergency entry, else that weekday's own hours, else the usual; null on a day off. */
export function hoursOn(day: DayKey, hours: WorkHours): DayHours | null {
  const extra = hours.extra?.[day];
  if (extra) return extra;
  const wd = weekday(day);
  if (!hours.days.includes(wd)) return null;
  return hours.perDay?.[wd] ?? { start: hours.start, end: hours.end };
}

function localTime(day: DayKey, minutes: number): number {
  const [y, m, n] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1, 0, minutes).getTime();
}

/** The working-hours window that starts on `day`, or null on a day off. */
export function workWindow(day: DayKey, hours: WorkHours): TimeSpan | null {
  const h = hoursOn(day, hours);
  if (!h) return null;
  const start = localTime(day, h.start);
  const end = h.end > h.start ? localTime(day, h.end) : localTime(addDays(day, 1), h.end);
  return { start, end };
}

/** Minutes of `spans` inside [from, to) that fall outside working hours. */
function minutesOutside(spans: readonly TimeSpan[], from: number, to: number, day: DayKey, hours: WorkHours): number {
  const all = coveredMinutes(spans, from, to);
  let inside = 0;
  // A night shift that started the day before can reach into this day.
  for (const d of [addDays(day, -1), day]) {
    const w = workWindow(d, hours);
    if (w) inside += coveredMinutes(spans, Math.max(from, w.start), Math.min(to, w.end));
  }
  return Math.max(0, all - inside);
}

export interface AppSpan extends TimeSpan {
  /** The Android package or the computer app's name. */
  app: string;
}

export interface WorkUse {
  /** Minutes in work apps, and the part of them outside working hours. */
  work: number;
  after: number;
  /** The same for apps used for both work and the rest of life. */
  mixed: number;
  mixedAfter: number;
  /** Minutes after midnight of the first and last use of a work app, or -1. */
  first: number;
  last: number;
}

export const NO_WORK_USE: WorkUse = { work: 0, after: 0, mixed: 0, mixedAfter: 0, first: -1, last: -1 };

/** Minutes in work and mixed apps each day, inside and outside working hours, from when each app was in front. */
export function workUseByDay(
  spans: readonly AppSpan[],
  chosen: ReadonlyMap<string, AppKind>,
  hours: WorkHours,
  days: readonly DayKey[],
): Map<DayKey, WorkUse> {
  const work: TimeSpan[] = [];
  const mixed: TimeSpan[] = [];
  for (const s of spans) {
    if (!(s.end > s.start)) continue;
    const kind = appKind(s.app, chosen);
    if (kind === 'work') work.push(s);
    else if (kind === 'both') mixed.push(s);
  }
  const out = new Map<DayKey, WorkUse>();
  for (const day of days) {
    const from = localTime(day, 0);
    const to = localTime(addDays(day, 1), 0);
    const inDay = work.filter((s) => s.end > from && s.start < to);
    out.set(day, {
      work: coveredMinutes(work, from, to),
      after: minutesOutside(work, from, to, day, hours),
      mixed: coveredMinutes(mixed, from, to),
      mixedAfter: minutesOutside(mixed, from, to, day, hours),
      first: inDay.length ? Math.floor((Math.max(from, Math.min(...inDay.map((s) => s.start))) - from) / MINUTE) : -1,
      last: inDay.length ? Math.min(DAY_MINUTES, Math.ceil((Math.min(to, Math.max(...inDay.map((s) => s.end))) - from) / MINUTE)) : -1,
    });
  }
  return out;
}

export interface CalendarEvent extends TimeSpan {
  allDay: boolean;
  /** False for events marked free, tentative-free or cancelled. */
  busy: boolean;
}

export interface Meetings {
  /** Minutes in meetings (overlaps counted once). */
  minutes: number;
  count: number;
  /** The longest run of meetings with no real gap between them, in minutes. */
  chain: number;
  /** Meeting minutes outside working hours. */
  after: number;
}

export const NO_MEETINGS: Meetings = { minutes: 0, count: 0, chain: 0, after: 0 };
/** A gap shorter than this between two meetings is no break. */
export const BACK_TO_BACK_MINUTES = 10;
/** Longer events are blocks of time (travel, leave, focus), not meetings. */
const LONGEST_MEETING = 8 * 60 * MINUTE;

/** The calendar's meetings each day, for past days and the days ahead alike. */
export function meetingsByDay(events: readonly CalendarEvent[], hours: WorkHours, days: readonly DayKey[]): Map<DayKey, Meetings> {
  const meetings = events.filter((e) => !e.allDay && e.busy && e.end > e.start && e.end - e.start <= LONGEST_MEETING);
  const out = new Map<DayKey, Meetings>();
  for (const day of days) {
    const from = localTime(day, 0);
    const to = localTime(addDays(day, 1), 0);
    const today = meetings
      .filter((e) => e.start >= from && e.start < to)
      .map((e) => ({ start: e.start, end: Math.min(e.end, to) }))
      .sort((a, b) => a.start - b.start);
    let chain = 0;
    let run: TimeSpan | null = null;
    for (const e of today) {
      if (run && e.start - run.end < BACK_TO_BACK_MINUTES * MINUTE) run.end = Math.max(run.end, e.end);
      else run = { ...e };
      chain = Math.max(chain, run.end - run.start);
    }
    out.set(day, {
      minutes: coveredMinutes(today, from, to),
      count: today.length,
      chain: Math.round(chain / MINUTE),
      after: minutesOutside(today, from, to, day, hours),
    });
  }
  return out;
}

/** A day's work picture from every device, as the model reads it. */
export interface WorkDay {
  day: DayKey;
  /** Minutes in work apps across phone and computers, and the part outside working hours. */
  work: number;
  after: number;
  mixed: number;
  mixedAfter: number;
  /** Minutes from the first to the last work activity (apps or meetings), or 0. */
  span: number;
  meetings: number;
  meetingCount: number;
  chain: number;
  meetingsAfter: number;
  /** Which sources had anything to say that day; a source missing is unknown, not zero. */
  hasApps: boolean;
  hasCalendar: boolean;
}

export interface WorkUseRow extends WorkUse {
  device: string;
  day: DayKey;
}

export interface MeetingsRow extends Meetings {
  device: string;
  day: DayKey;
  /** Minutes after midnight of the first meeting's start and the last one's end, or -1. */
  first: number;
  last: number;
}

export function workRowId(device: string, day: DayKey): string {
  return `${device}|${day}`;
}

function splitId(id: string): { device: string; day: DayKey } | null {
  const bar = id.lastIndexOf('|');
  if (bar <= 0) return null;
  const day = id.slice(bar + 1);
  return isDayKey(day) ? { device: id.slice(0, bar), day } : null;
}

function mins(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= DAY_MINUTES ? Math.round(value) : fallback;
}

function clock(value: unknown): number {
  return value === -1 ? -1 : mins(value, -1);
}

export function normaliseWorkUse(id: string, row: Record<string, unknown>): WorkUseRow | null {
  const key = splitId(id);
  if (!key) return null;
  const work = mins(row.work);
  const mixed = mins(row.mixed);
  return {
    ...key,
    work,
    after: Math.min(work, mins(row.after)),
    mixed,
    mixedAfter: Math.min(mixed, mins(row.mixedAfter)),
    first: clock(row.first),
    last: clock(row.last),
  };
}

export function normaliseMeetings(id: string, row: Record<string, unknown>): MeetingsRow | null {
  const key = splitId(id);
  if (!key) return null;
  const minutes = mins(row.minutes);
  const count = typeof row.count === 'number' && Number.isInteger(row.count) && row.count >= 0 && row.count <= 100 ? row.count : 0;
  return {
    ...key,
    minutes,
    count,
    chain: Math.min(minutes, mins(row.chain)),
    after: Math.min(minutes, mins(row.after)),
    first: clock(row.first),
    last: clock(row.last),
  };
}

/** First start and last end of the day's meetings, in minutes after midnight, or -1. */
export function meetingBounds(events: readonly CalendarEvent[], day: DayKey): { first: number; last: number } {
  const from = localTime(day, 0);
  const to = localTime(addDays(day, 1), 0);
  const today = events.filter(
    (e) => !e.allDay && e.busy && e.end > e.start && e.end - e.start <= LONGEST_MEETING && e.start >= from && e.start < to,
  );
  if (!today.length) return { first: -1, last: -1 };
  return {
    first: Math.floor((Math.min(...today.map((e) => e.start)) - from) / MINUTE),
    last: Math.min(DAY_MINUTES, Math.ceil((Math.min(to, Math.max(...today.map((e) => e.end))) - from) / MINUTE)),
  };
}

/**
 * Each day's work picture from every device's rows. App minutes add up
 * across devices (a phone and a laptop are used at different moments more
 * often than not, and the cap keeps it sane). Calendars are usually the
 * same calendar seen from two phones, so meetings take the largest figure.
 */
export function combineWork(apps: readonly WorkUseRow[], meetings: readonly MeetingsRow[]): WorkDay[] {
  const out = new Map<DayKey, WorkDay & { first: number; last: number }>();
  const get = (day: DayKey) => {
    let d = out.get(day);
    if (!d) {
      d = {
        day,
        work: 0,
        after: 0,
        mixed: 0,
        mixedAfter: 0,
        span: 0,
        meetings: 0,
        meetingCount: 0,
        chain: 0,
        meetingsAfter: 0,
        hasApps: false,
        hasCalendar: false,
        first: -1,
        last: -1,
      };
      out.set(day, d);
    }
    return d;
  };
  const widen = (d: { first: number; last: number }, first: number, last: number) => {
    if (first < 0 || last < 0) return;
    d.first = d.first < 0 ? first : Math.min(d.first, first);
    d.last = Math.max(d.last, last);
  };
  for (const r of apps) {
    const d = get(r.day);
    d.hasApps = true;
    d.work = Math.min(DAY_MINUTES, d.work + r.work);
    d.after = Math.min(d.work, d.after + r.after);
    d.mixed = Math.min(DAY_MINUTES, d.mixed + r.mixed);
    d.mixedAfter = Math.min(d.mixed, d.mixedAfter + r.mixedAfter);
    widen(d, r.first, r.last);
  }
  for (const r of meetings) {
    const d = get(r.day);
    d.hasCalendar = true;
    d.meetings = Math.max(d.meetings, r.minutes);
    d.meetingCount = Math.max(d.meetingCount, r.count);
    d.chain = Math.max(d.chain, r.chain);
    d.meetingsAfter = Math.max(d.meetingsAfter, r.after);
    widen(d, r.first, r.last);
  }
  return [...out.values()]
    .map(({ first, last, ...d }) => ({ ...d, span: first >= 0 && last > first ? last - first : 0 }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** Rows older than this are dropped by the device that wrote them. */
export const WORK_KEEP_DAYS = 120;
/** How far ahead the calendar is read, for the forecast. */
export const CALENDAR_AHEAD_DAYS = 14;

function counted(app: string, chosen: ReadonlyMap<string, AppKind>): boolean {
  const kind = appKind(app, chosen);
  return kind === 'work' || kind === 'both';
}

/** The phone apps to watch: known work apps and every app the person marked, less the ones they marked personal. */
export function trackedApps(chosen: ReadonlyMap<string, AppKind>): string[] {
  const all = new Set([...Object.keys(KNOWN_PHONE_APPS), ...[...chosen.keys()].filter((a) => !a.startsWith(COMPUTER_PREFIX))]);
  return [...all].filter((app) => counted(app, chosen)).sort();
}

/** The computer apps to watch, by the names the companion reports (without the mark). */
export function trackedComputerApps(chosen: ReadonlyMap<string, AppKind>): string[] {
  const all = new Set([
    ...Object.keys(KNOWN_COMPUTER_APPS).map(computerAppId),
    ...[...chosen.keys()].filter((a) => a.startsWith(COMPUTER_PREFIX)),
  ]);
  return [...all]
    .filter((app) => counted(app, chosen))
    .map((app) => app.slice(COMPUTER_PREFIX.length))
    .sort();
}

export interface WorkWeek {
  /** Days in the last week with anything read. */
  days: number;
  meetings: number;
  apps: number;
  /** Work minutes outside working hours: apps and meetings. */
  after: number;
  /** The longest day, from first to last work activity, in minutes. */
  longest: number;
  /** Meeting minutes booked in the next two weeks. */
  ahead: number;
  /** Days off in the last week given up to emergency work, and the minutes worked on them. */
  daysOffWorked: number;
  daysOffMinutes: number;
}

/** Minutes in a stretch of hours; one that ends before it starts runs past midnight. */
export function stretchMinutes(h: DayHours): number {
  return h.end > h.start ? h.end - h.start : DAY_MINUTES - h.start + h.end;
}

/** The last seven days up to `today`, and the meetings already booked after it. */
export function workWeek(days: readonly WorkDay[], today: DayKey, extras: readonly ExtraWork[] = []): WorkWeek {
  const from = addDays(today, -6);
  const out: WorkWeek = { days: 0, meetings: 0, apps: 0, after: 0, longest: 0, ahead: 0, daysOffWorked: 0, daysOffMinutes: 0 };
  for (const e of extras) {
    if (e.day < from || e.day > today) continue;
    out.daysOffWorked += 1;
    out.daysOffMinutes += stretchMinutes(e);
  }
  for (const d of days) {
    if (d.day > today) {
      if (d.day <= addDays(today, CALENDAR_AHEAD_DAYS)) out.ahead += d.meetings;
      continue;
    }
    if (d.day < from) continue;
    out.days += 1;
    out.meetings += d.meetings;
    out.apps += d.work;
    out.after += d.after + d.meetingsAfter;
    out.longest = Math.max(out.longest, d.span);
  }
  return out;
}
