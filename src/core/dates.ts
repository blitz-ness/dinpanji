/**
 * Calendar days as plain strings ("2026-12-12"), always in the device's local
 * time zone. A habit day is a local calendar day, so a check-in at 23:50 in
 * Dhaka belongs to that Dhaka day wherever the data later syncs to.
 */
export type DayKey = string;

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** The local calendar day of a Date. */
export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isDayKey(value: unknown): value is DayKey {
  if (typeof value !== 'string') return false;
  const m = DAY_KEY.exec(value);
  if (!m) return false;
  const d = parseUtc(value);
  return formatUtc(d) === value;
}

/** Midnight UTC of the day, used only for day arithmetic (no DST surprises). */
function parseUtc(day: DayKey): number {
  const m = DAY_KEY.exec(day);
  if (!m) throw new RangeError(`Not a day key: ${day}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatUtc(ms: number): DayKey {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** A local Date at noon of the day, safe for display formatting. */
export function dateOf(day: DayKey): Date {
  const m = DAY_KEY.exec(day);
  if (!m) throw new RangeError(`Not a day key: ${day}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

export function addDays(day: DayKey, days: number): DayKey {
  return formatUtc(parseUtc(day) + days * MS_PER_DAY);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: DayKey, to: DayKey): number {
  return Math.round((parseUtc(to) - parseUtc(from)) / MS_PER_DAY);
}

/** Day of the week, 0 = Sunday ... 6 = Saturday. */
export function weekday(day: DayKey): number {
  return new Date(parseUtc(day)).getUTCDay();
}

/** The first day of the week that contains `day`, for a week starting on `weekStart` (0-6). */
export function startOfWeek(day: DayKey, weekStart: number): DayKey {
  const offset = (weekday(day) - weekStart + 7) % 7;
  return addDays(day, -offset);
}

export function startOfMonth(day: DayKey): DayKey {
  return `${day.slice(0, 8)}01`;
}

/** Number of days in the month containing `day`. */
export function daysInMonth(day: DayKey): number {
  const m = DAY_KEY.exec(day);
  if (!m) throw new RangeError(`Not a day key: ${day}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
}

/** Days from `from` to `to`, both included, oldest first. Empty if `to` is before `from`. */
export function dayRange(from: DayKey, to: DayKey): DayKey[] {
  const count = daysBetween(from, to);
  const out: DayKey[] = [];
  for (let i = 0; i <= count; i++) out.push(addDays(from, i));
  return out;
}

export function minDay(a: DayKey, b: DayKey): DayKey {
  return a <= b ? a : b;
}

export function maxDay(a: DayKey, b: DayKey): DayKey {
  return a >= b ? a : b;
}
