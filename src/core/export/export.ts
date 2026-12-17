/**
 * Turns your data into files you can keep: a JSON file with everything, and a
 * CSV file of daily totals that opens in any spreadsheet. Both are plain text
 * and never encrypted, so they stay readable without Dinpanji.
 */
import type { DayKey } from '../dates';
import type { FocusSession } from '../focus/focus';
import { buildLogs, isDoneOn } from '../habits/log';
import type { WeekReview } from '../habits/review';
import type { CheckIn, Habit, RestDay } from '../habits/types';
import type { DailyOne } from '../daily/daily';
import type { Aim, LifeArea } from '../compass/compass';
import type { DayLog } from '../daylog/daylog';
import type { AttentionDay, Distraction } from '../attention/attention';
import type { Move } from '../body/body';
import type { Reflection, UndoneItem } from '../reflect/reflect';
import type { MoneyMonth } from '../money/money';
import type { Book, Highlight, ReadDay } from '../reading/reading';
import type { Pause } from '../pause/pause';
import type { Contact, Person } from '../people/people';
import type { PlanItem } from '../plan/plan';
import type { Note } from '../notes/notes';
import type { Reset } from '../reset/reset';
import type { Urge } from '../habits/urges';
import { EXPORT_FORMAT, EXPORT_VERSION } from './format';

export { EXPORT_FORMAT, EXPORT_VERSION } from './format';

export type ExportKind = 'json' | 'csv';

export interface ExportData {
  habits: Habit[];
  checkIns: CheckIn[];
  rests: RestDay[];
  reviews: WeekReview[];
  focusSessions: FocusSession[];
  urges: Urge[];
  dailies: DailyOne[];
  dayLogs: DayLog[];
  lifeAreas: LifeArea[];
  aims: Aim[];
  /** Which area each habit serves. */
  habitAreas: { habitId: string; areaId: string }[];
  planItems: PlanItem[];
  moves: Move[];
  /** Planned rest days for the whole of you. */
  bodyRests: DayKey[];
  attention: AttentionDay[];
  distractions: Distraction[];
  reflections: Reflection[];
  undone: UndoneItem[];
  /** For the life-in-weeks picture, or 0. */
  birthYear: number;
  /** The VO2 max aimed for, or 0. */
  vo2Goal: number;
  /** The monthly look back at money: no amounts. */
  moneyMonths: MoneyMonth[];
  books: Book[];
  highlights: Highlight[];
  readDays: ReadDay[];
  /** Gentle seasons, when every habit rested. */
  pauses: Pause[];
  people: Person[];
  contacts: Contact[];
  /** Book notes: ikigai, values, frictions, wins, worries, energy, season look-backs and cravings. */
  notes: Note[];
  /** Dopamine resets. */
  resets: Reset[];
  settings: { habitLimit: number; petName: string; petColor: string; petHidden: boolean };
}

export interface ExportMeta {
  /** When the file was made, as an ISO 8601 time. */
  exportedAt: string;
  appVersion: string;
}

const byDayThen =
  <T extends { day: DayKey }>(key: (item: T) => string) =>
  (a: T, b: T) =>
    a.day < b.day ? -1 : a.day > b.day ? 1 : key(a).localeCompare(key(b));

/** Everything, in a documented shape that a later version can import. */
export function exportJson(data: ExportData, meta: ExportMeta): string {
  return `${JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: meta.exportedAt,
      appVersion: meta.appVersion,
      settings: data.settings,
      habits: data.habits,
      checkIns: [...data.checkIns].sort(byDayThen((c) => `${c.habitId}|${c.device}`)),
      restDays: [...data.rests].sort(byDayThen((r) => r.habitId)),
      reviews: [...data.reviews].sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
      focusSessions: [...data.focusSessions].sort((a, b) => a.start - b.start || a.device.localeCompare(b.device)),
      urges: [...data.urges].sort((a, b) => a.at - b.at || a.device.localeCompare(b.device)),
      dailies: [...data.dailies].sort((a, b) => a.day.localeCompare(b.day)),
      dayLogs: [...data.dayLogs].sort((a, b) => a.day.localeCompare(b.day)),
      lifeAreas: [...data.lifeAreas].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
      aims: [...data.aims].sort((a, b) => a.period.localeCompare(b.period)),
      habitAreas: [...data.habitAreas].sort((a, b) => a.habitId.localeCompare(b.habitId)),
      planItems: [...data.planItems].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
      moves: [...data.moves].sort((a, b) => a.day.localeCompare(b.day) || a.at - b.at || a.id.localeCompare(b.id)),
      bodyRests: [...data.bodyRests].sort(),
      attention: [...data.attention].sort((a, b) => a.day.localeCompare(b.day)),
      distractions: [...data.distractions].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
      reflections: [...data.reflections].sort((a, b) => a.day.localeCompare(b.day)),
      undone: [...data.undone].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
      birthYear: data.birthYear,
      vo2Goal: data.vo2Goal,
      moneyMonths: [...data.moneyMonths].sort((a, b) => a.month.localeCompare(b.month)),
      books: [...data.books].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
      highlights: [...data.highlights].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id)),
      readDays: [...data.readDays].sort((a, b) => a.day.localeCompare(b.day) || a.bookId.localeCompare(b.bookId)),
      pauses: [...data.pauses].sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id)),
      people: [...data.people].sort((a, b) => a.since.localeCompare(b.since) || a.id.localeCompare(b.id)),
      contacts: [...data.contacts].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id)),
      notes: [...data.notes].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id)),
      resets: [...data.resets].sort((a, b) => a.from.localeCompare(b.from) || a.id.localeCompare(b.id)),
    },
    null,
    2,
  )}\n`;
}

export const CSV_COLUMNS = ['date', 'habit', 'kind', 'amount', 'target', 'unit', 'tiny', 'done', 'rest_day'] as const;

/**
 * Quotes a text cell when it needs it. A cell that starts like a formula gets
 * a leading apostrophe, so a spreadsheet shows it as text and never runs it.
 */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * One row for each habit on each day that has a check-in or a rest day, with
 * the total from all devices. Sorted by date, then by the habit's place in
 * the list. Habits without a name are left out, as they are in the app.
 */
export function exportCsv(data: ExportData): string {
  const logs = buildLogs(data.checkIns, data.rests);
  const habits = data.habits.filter((h) => h.name.length > 0);
  const rank = new Map(habits.map((h, i) => [h.id, i]));
  const rows: { day: DayKey; rank: number; cells: (string | number)[] }[] = [];

  for (const habit of habits) {
    const log = logs.get(habit.id);
    if (!log) continue;
    const days = new Set<DayKey>([...log.totals.keys(), ...log.rests]);
    for (const day of days) {
      const total = log.totals.get(day);
      rows.push({
        day,
        rank: rank.get(habit.id) ?? 0,
        cells: [
          day,
          habit.name,
          habit.kind,
          total?.amount ?? 0,
          habit.target,
          habit.unit,
          total?.tiny ? 'yes' : 'no',
          isDoneOn(habit, log, day) ? 'yes' : 'no',
          log.rests.has(day) ? 'yes' : 'no',
        ],
      });
    }
  }

  rows.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.rank - b.rank));
  const lines = [CSV_COLUMNS.join(','), ...rows.map((r) => r.cells.map(csvCell).join(','))];
  return `${lines.join('\r\n')}\r\n`;
}

/** A file name such as sirel-2026-12-13.csv, from the local day. */
export function exportFileName(kind: ExportKind, day: DayKey): string {
  return `sirel-${day}.${kind}`;
}

export const EXPORT_MIME: Record<ExportKind, string> = {
  json: 'application/json',
  csv: 'text/csv',
};
