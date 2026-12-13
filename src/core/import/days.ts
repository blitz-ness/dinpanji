/**
 * Reads the dates that habit apps write. A column of dates is read together,
 * so "03/04/2025" is placed by the other dates in the same file: if any first
 * number is above 12 the file is day first, if any second number is, it is
 * month first, and if the file never says, month first, as most apps write it.
 */
import { isDayKey, type DayKey } from '../dates';

export type DayOrder = 'dmy' | 'mdy';

const ISO = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[T\s])/;
const COMPACT = /^(\d{4})(\d{2})(\d{2})$/;
const SLASHED = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:$|[T\s,])/;

function pad(n: string): string {
  return n.length === 1 ? `0${n}` : n;
}

function key(y: string, m: string, d: string): DayKey | null {
  const day = `${y}-${pad(m)}-${pad(d)}`;
  return isDayKey(day) ? day : null;
}

/** Decides day-first or month-first from all the dates in a column. */
export function dayOrderOf(values: Iterable<string>): DayOrder {
  for (const value of values) {
    const m = SLASHED.exec(value.trim());
    if (!m) continue;
    if (Number(m[1]) > 12) return 'dmy';
    if (Number(m[2]) > 12) return 'mdy';
  }
  return 'mdy';
}

/** A day key from a date cell, or null when it isn't a date. A time after the date is ignored. */
export function readDay(value: string, order: DayOrder = 'mdy'): DayKey | null {
  const text = value.trim();
  let m = ISO.exec(text);
  if (m) return key(m[1]!, m[2]!, m[3]!);
  m = COMPACT.exec(text);
  if (m) return key(m[1]!, m[2]!, m[3]!);
  m = SLASHED.exec(text);
  if (m) return order === 'dmy' ? key(m[3]!, m[2]!, m[1]!) : key(m[3]!, m[1]!, m[2]!);
  return null;
}
