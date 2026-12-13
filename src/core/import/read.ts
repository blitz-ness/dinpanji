/**
 * Works out what the chosen files are and reads them into one import plan.
 * Nothing is saved here; the plan is shown first, and saved only on a tap.
 */
import { PlanBuilder, tidyName, type HabitInfo } from './builder';
import { parseCsv, type CsvRow } from './csv';
import { readJson } from './json';
import { isHabitList, isHeaderless, readHabitList, readSingleHabit, readTable } from './tables';
import { MAX_IMPORT_HABITS, MAX_IMPORT_ROWS, type ImportFile, type ImportRead, type ImportSource } from './types';

const baseName = (path: string) => path.split('/').pop() ?? path;

/** Loop names each habit's folder "001 Floss"; the number keeps the order and isn't part of the name. */
function folderHabitName(path: string): string {
  const parts = path.split('/');
  const folder = parts[parts.length - 2] ?? '';
  return tidyName(folder.replace(/^\d+\s+/, ''));
}

function isJson(file: ImportFile): boolean {
  return /\.json$/i.test(file.name) || /^﻿?\s*[[{]/.test(file.text);
}

export function readImportFiles(files: ImportFile[]): ImportRead {
  const json = files.filter(isJson);
  if (json.length > 0 && json.length === files.length) {
    if (json.length !== 1) return { ok: false, problem: 'unknown' };
    return checkLimits(readJson(json[0]!.text));
  }

  const tables = files
    .filter((f) => !isJson(f) && !/^__MACOSX\//.test(f.name))
    .map((f) => ({ name: f.name, rows: parseCsv(f.text) }))
    .filter((t) => t.rows.length > 0);
  const rowCount = tables.reduce((sum, t) => sum + t.rows.length, 0);
  if (rowCount > MAX_IMPORT_ROWS) return { ok: false, problem: 'tooBig' };

  const builder = new PlanBuilder();
  const known = new Map<string, HabitInfo>();
  for (const t of tables) {
    if (isHabitList(t.rows)) for (const [k, v] of readHabitList(t.rows)) known.set(k, v);
  }

  const scores = (t: { name: string }) => /(^|\/)scores\.csv$/i.test(t.name);
  const history = tables.filter((t) => !isHabitList(t.rows) && !scores(t));
  const wide = history.filter((t) => !isHeaderless(t.rows));
  const single = history.filter((t) => isHeaderless(t.rows));

  let source: ImportSource | null = null;
  for (const t of wide) {
    const found = readTable(t.rows, t.name, builder, known);
    if (found && (source === null || found === 'loop')) source = found;
  }
  // Loop writes each habit twice: in the shared Checkmarks.csv and in the habit's own folder.
  // Read the folders only when the shared file wasn't there, so no day counts twice.
  if (source === null) {
    for (const t of single) {
      const name = /\//.test(t.name) ? folderHabitName(t.name) : tidyName(baseName(t.name).replace(/\.\w+$/, ''));
      const info = known.get(name.toLowerCase()) ?? {};
      if (readSingleHabit(t.rows as CsvRow[], name, builder, info)) source = 'loop';
    }
  }

  if (source === null || builder.habitCount === 0) {
    return { ok: false, problem: tables.some(scores) ? 'scores' : 'unknown' };
  }
  return checkLimits({ ok: true, plan: builder.build(source) });
}

function checkLimits(read: ImportRead): ImportRead {
  if (!read.ok) return read;
  if (read.plan.habits.length > MAX_IMPORT_HABITS || read.plan.days.length > MAX_IMPORT_ROWS) {
    return { ok: false, problem: 'tooBig' };
  }
  return read;
}
