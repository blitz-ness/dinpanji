/**
 * Reads habit history from CSV tables. Three shapes are understood:
 *
 * - Long: one row per habit per day, with a date column and a habit column,
 *   as Dinpanji, Habitify and most apps and spreadsheets write.
 * - Wide: a date column, then one column per habit, as Loop Habit Tracker
 *   writes in its Checkmarks.csv and as people keep a tracker in a sheet.
 * - One habit: rows of a date and a value with no header, as Loop writes in
 *   each habit's own folder.
 */
import { HABIT_KINDS, type HabitKind } from '../habits/types';
import { median, PlanBuilder, type HabitInfo } from './builder';
import { cleanCell, type CsvRow } from './csv';
import { dayOrderOf, readDay } from './days';
import type { ImportSource } from './types';

const DATE = ['date', 'day', 'datum', 'তারিখ', 'দিন'];
const HABIT = ['habit', 'habit name', 'name', 'title', 'task', 'অভ্যাস'];
const AMOUNT = ['amount', 'value', 'count', 'quantity', 'total', 'total log', 'progress', 'reps', 'times'];
const DONE = ['done', 'completed', 'complete', 'status', 'result', 'checked'];
const UNIT = ['unit', 'units'];
const TARGET = ['target', 'goal', 'target value'];
const KIND = ['kind'];
const TINY = ['tiny'];
const REST = ['rest day', 'rest', 'skipped'];

const YES = /^(y|yes|true|1|done|completed?|success(ful)?|succeeded|checked|x|✓|✔|✔️|হ্যাঁ)$/i;
const SKIP = /^(skip|skipped|rest|rest day)$/i;

function header(value: string): string {
  return cleanCell(value).toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').replace(/\?$/, '');
}

function find(headers: string[], names: string[]): number {
  return headers.findIndex((h) => names.includes(h));
}

/** A number from a cell, reading a decimal comma too. NaN when there is none. */
export function readNumber(value: string): number {
  const text = cleanCell(value).replace(/\s/g, '');
  if (text === '') return NaN;
  const normal = !text.includes('.') && /^-?\d+,\d+$/.test(text) ? text.replace(',', '.') : text;
  return /^-?\d*\.?\d+$/.test(normal) ? Number(normal) : NaN;
}

function isDoneWord(value: string): boolean {
  const text = cleanCell(value);
  return YES.test(text) || /complet|success/i.test(text);
}

function isSkipWord(value: string): boolean {
  const text = cleanCell(value);
  return SKIP.test(text) || /^skip/i.test(text);
}

const MINUTES = /^(m|min|mins|minute|minutes|মিনিট)$/i;
const HOURS = /^(h|hr|hrs|hour|hours|ঘণ্টা)$/i;
const SECONDS = /^(s|sec|secs|second|seconds|সেকেন্ড)$/i;

/**
 * Settles a habit's kind and target from what was read, when the file didn't
 * say: a time unit makes it a minutes habit, amounts above 1 make it a count,
 * and anything else is a plain check. The target is the usual amount on days
 * it was done.
 */
export function settleHabit(builder: PlanBuilder, name: string, doneAmounts: number[]): void {
  const info = builder.info(name);
  if (!info) return;
  const unit = (info.unit ?? '').trim();
  if (info.kind) {
    if ((info.kind === 'count' || info.kind === 'minutes') && !info.target) {
      builder.habit(name, { target: median(doneAmounts) ?? median(builder.amounts(name)) ?? 1 });
    }
    return;
  }
  const factor = HOURS.test(unit) ? 60 : SECONDS.test(unit) ? 1 / 60 : MINUTES.test(unit) ? 1 : 0;
  if (factor > 0) {
    builder.scale(name, factor);
    const base = info.target ?? median(doneAmounts) ?? median(builder.amounts(name));
    builder.habit(name, { kind: 'minutes', target: Math.max(1, Math.round((base ?? 20) * factor)), unit: '' });
    return;
  }
  const amounts = builder.amounts(name);
  if ((info.target ?? 1) > 1 || amounts.some((a) => a > 1 || !Number.isInteger(a))) {
    builder.habit(name, { kind: 'count', target: info.target ?? median(doneAmounts) ?? median(amounts) ?? 1 });
    return;
  }
  builder.habit(name, { kind: 'check', unit: '' });
}

/** Rows of a long table: one habit on one day per row. */
function readLong(rows: CsvRow[], headers: string[], builder: PlanBuilder): ImportSource {
  const col = {
    date: find(headers, DATE),
    habit: find(headers, HABIT),
    amount: find(headers, AMOUNT),
    done: find(headers, DONE),
    unit: find(headers, UNIT),
    target: find(headers, TARGET),
    kind: find(headers, KIND),
    tiny: find(headers, TINY),
    rest: find(headers, REST),
  };
  const source: ImportSource =
    headers.join(',') === 'date,habit,kind,amount,target,unit,tiny,done,rest day'
      ? 'dinpanji'
      : headers.includes('total log') && headers.includes('habit id')
        ? 'habitify'
        : 'csv';
  const order = dayOrderOf(rows.map((r) => r[col.date] ?? ''));
  const doneAmounts = new Map<string, number[]>();
  const names = new Set<string>();

  for (const row of rows) {
    const day = readDay(cleanCell(row[col.date]), order);
    const rawKind = col.kind >= 0 ? cleanCell(row[col.kind]).toLowerCase() : '';
    const info: HabitInfo = {};
    if ((HABIT_KINDS as readonly string[]).includes(rawKind)) info.kind = rawKind as HabitKind;
    const unit = col.unit >= 0 ? cleanCell(row[col.unit]) : '';
    if (unit) info.unit = unit;
    const target = col.target >= 0 ? readNumber(row[col.target] ?? '') : NaN;
    if (target > 0) info.target = target;
    const name = day ? builder.habit(cleanCell(row[col.habit]), info) : null;
    if (!day || !name) {
      builder.skippedRows += 1;
      continue;
    }

    const doneCell = col.done >= 0 ? (row[col.done] ?? '') : '';
    const done = isDoneWord(doneCell);
    const tiny = col.tiny >= 0 && isDoneWord(row[col.tiny] ?? '');
    if ((col.rest >= 0 && isDoneWord(row[col.rest] ?? '')) || (col.done >= 0 && isSkipWord(doneCell))) builder.rest(name, day);

    let amount = col.amount >= 0 ? readNumber(row[col.amount] ?? '') : 0;
    if (!(amount > 0)) amount = 0;
    names.add(name);
    if (source === 'dinpanji') {
      builder.amount(name, day, amount, tiny);
      continue;
    }
    if (col.done >= 0 && !done) {
      // A row marked not done may still hold part of a count, such as 5 of 8 glasses.
      if (amount > 0) builder.amount(name, day, amount);
      continue;
    }
    // A done row with no amount counts once, and so does a row in a file that has neither column.
    if (amount === 0 && (col.done >= 0 || col.amount < 0)) amount = 1;
    if (done && amount > 0) {
      const list = doneAmounts.get(name) ?? [];
      list.push(amount);
      doneAmounts.set(name, list);
    }
    builder.amount(name, day, amount, tiny);
  }

  for (const name of names) settleHabit(builder, name, doneAmounts.get(name) ?? []);
  return source;
}

/** Loop Habit Tracker's values: 2 done by hand, 1 filled in by Loop, 0 not done, 3 skipped, -1 unknown. */
const LOOP_VALUES = new Set([-1, 0, 1, 2, 3]);

function isLoopShaped(values: number[], fileName: string): boolean {
  if (/(^|\/)checkmarks\.csv$/i.test(fileName)) return true;
  return values.some((v) => v === -1) || (values.some((v) => v === 2) && values.every((v) => LOOP_VALUES.has(v)));
}

/**
 * One habit's column of numbers. In Loop's files a habit with only the five
 * status values is a yes-or-no habit, and any other number is an amount,
 * which Loop may write in thousandths.
 */
function readColumn(
  builder: PlanBuilder,
  name: string,
  cells: { day: string; value: string }[],
  loop: boolean,
  order: ReturnType<typeof dayOrderOf>,
): void {
  const read = cells.map((c) => ({ day: readDay(cleanCell(c.day), order), raw: cleanCell(c.value), value: readNumber(c.value) }));
  const numbers = read.map((r) => r.value).filter((v) => Number.isFinite(v));
  const info = builder.info(name);
  const numeric =
    info?.kind === 'count' || info?.kind === 'minutes' || (loop ? numbers.some((v) => !LOOP_VALUES.has(v)) : numbers.some((v) => v > 1));
  // Loop keeps amounts in thousandths (3.5 km is 3500). A file written that way has whole numbers only.
  const thousandths = loop && numeric && numbers.some((v) => v >= 1000) && read.every((r) => !r.raw.includes('.'));
  if (thousandths && info?.target !== undefined && info.target >= 1000) builder.habit(name, { target: info.target / 1000 });

  for (const { day, raw, value } of read) {
    if (!day) {
      builder.skippedRows += 1;
      continue;
    }
    if (loop) {
      if (value === 3) builder.rest(name, day);
      if (numeric) {
        if (value > 0) builder.amount(name, day, thousandths ? value / 1000 : value);
      } else if (value === 2) {
        builder.amount(name, day, 1);
      }
      continue;
    }
    if (Number.isFinite(value)) builder.amount(name, day, value);
    else if (isDoneWord(raw)) builder.amount(name, day, 1);
    else if (isSkipWord(raw)) builder.rest(name, day);
  }
  if (numeric && !info?.kind) builder.habit(name, { kind: 'count' });
  settleHabit(builder, name, []);
}

/** A date column, then one column for each habit. */
function readWide(rows: CsvRow[], headers: string[], fileName: string, builder: PlanBuilder, known: Map<string, HabitInfo>): ImportSource {
  const raw = rows[0] ?? [];
  const body = rows.slice(1);
  const dateCol = find(headers, DATE);
  const order = dayOrderOf(body.map((r) => r[dateCol] ?? ''));
  const values = body.flatMap((r) => r.filter((_, i) => i !== dateCol).map(readNumber)).filter((v) => Number.isFinite(v));
  const loop = isLoopShaped(values, fileName);

  for (let i = 0; i < raw.length; i++) {
    if (i === dateCol) continue;
    const name = builder.habit(cleanCell(raw[i]), known.get(cleanCell(raw[i]).toLowerCase()) ?? {});
    if (!name) continue;
    readColumn(
      builder,
      name,
      body.map((r) => ({ day: r[dateCol] ?? '', value: r[i] ?? '' })),
      loop,
      order,
    );
  }
  return loop ? 'loop' : 'csv';
}

/** Rows of a date and a value with no header: one habit, named after its folder or file. */
export function readSingleHabit(rows: CsvRow[], name: string, builder: PlanBuilder, info: HabitInfo = {}): boolean {
  const habit = builder.habit(name, info);
  if (!habit) return false;
  const order = dayOrderOf(rows.map((r) => r[0] ?? ''));
  readColumn(
    builder,
    habit,
    rows.map((r) => ({ day: r[0] ?? '', value: r[1] ?? '' })),
    true,
    order,
  );
  return true;
}

/** Whether a header row has no date column but its first cell is itself a date. */
export function isHeaderless(rows: CsvRow[]): boolean {
  const first = rows[0];
  return first !== undefined && first.length >= 2 && readDay(cleanCell(first[0])) !== null;
}

/**
 * Loop's Habits.csv: one row per habit with its name and, in newer versions,
 * its type, unit and target. Read so amounts land on the right kind of habit.
 */
export function readHabitList(rows: CsvRow[]): Map<string, HabitInfo> {
  const out = new Map<string, HabitInfo>();
  const headers = (rows[0] ?? []).map(header);
  const col = {
    name: find(headers, ['name']),
    type: find(headers, ['type', 'habit type']),
    unit: find(headers, UNIT),
    target: find(headers, TARGET),
    archived: find(headers, ['archived']),
  };
  if (col.name < 0) return out;
  for (const row of rows.slice(1)) {
    const name = cleanCell(row[col.name]);
    if (!name) continue;
    const info: HabitInfo = {};
    const type = col.type >= 0 ? cleanCell(row[col.type]).toLowerCase() : '';
    const target = col.target >= 0 ? readNumber(row[col.target] ?? '') : NaN;
    if (/num|measur/.test(type) || type === '1') {
      info.kind = 'count';
      if (target > 0) info.target = target;
      const unit = col.unit >= 0 ? cleanCell(row[col.unit]) : '';
      if (unit) info.unit = unit;
    } else if (/yes|bool/.test(type) || type === '0') {
      info.kind = 'check';
    }
    if (col.archived >= 0) info.archived = isDoneWord(row[col.archived] ?? '');
    out.set(name.toLowerCase(), info);
  }
  return out;
}

/** Whether a table is Loop's Habits.csv list rather than history. */
export function isHabitList(rows: CsvRow[]): boolean {
  const headers = (rows[0] ?? []).map(header);
  return headers.includes('name') && find(headers, DATE) < 0 && (headers.includes('position') || headers.includes('question'));
}

/** Reads one CSV table of history into the builder. Returns where it seems to come from, or null if it has no dates. */
export function readTable(
  rows: CsvRow[],
  fileName: string,
  builder: PlanBuilder,
  known: Map<string, HabitInfo> = new Map(),
): ImportSource | null {
  const headers = (rows[0] ?? []).map(header);
  if (find(headers, DATE) < 0) return null;
  if (find(headers, HABIT) >= 0) return readLong(rows.slice(1), headers, builder);
  if (headers.length >= 2) return readWide(rows, headers, fileName, builder, known);
  return null;
}
