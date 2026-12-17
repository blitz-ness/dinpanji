/**
 * A reading log (How to Read a Book, Building a Second Brain): the books
 * you're reading, have read and want to read, the days you read, and the
 * highlights and notes worth keeping, each linked to a life area if you like.
 */
import { isPeriodKey } from '../compass/compass';
import { isDayKey, type DayKey } from '../dates';

export const MAX_TITLE = 120;
export const MAX_AUTHOR = 80;
export const MAX_HIGHLIGHT = 500;
export const MAX_HIGHLIGHT_NOTE = 300;

export const BOOK_STATUSES = ['reading', 'later', 'done'] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];

/** How closely to read it (How to Read a Book): look it over, read it through, or study it against other books. */
export const READ_LEVELS = ['skim', 'read', 'study'] as const;
export type ReadLevel = (typeof READ_LEVELS)[number];

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  /** The day it was started and finished, or '' when not yet. */
  startedOn: DayKey | '';
  finishedOn: DayKey | '';
  createdAt: number;
  level?: ReadLevel;
}

export interface Highlight {
  id: string;
  bookId: string;
  day: DayKey;
  text: string;
  note: string;
  areaId: string;
  /** The aim it helps with, by its period ("2026-Q4"), so it turns up where the work is (Building a Second Brain). */
  aim?: string;
  /** The last day it was asked about, and how many times in a row it was remembered; see recall.ts. */
  seenOn?: DayKey;
  step?: number;
}

/** The book id of reading logged without naming a book. */
export const NO_BOOK = 'none';
const DAY_MINUTES = 24 * 60;

/** A day you read a book; one row per book and day, keyed `bookId|day`. */
export interface ReadDay {
  bookId: string;
  day: DayKey;
  /** Minutes read, when they were logged. */
  minutes?: number;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function cleanTitle(text: string): string {
  return clean(text, MAX_TITLE);
}

export function cleanAuthor(text: string): string {
  return clean(text, MAX_AUTHOR);
}

export function cleanHighlight(text: string): string {
  return typeof text === 'string'
    ? text
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, MAX_HIGHLIGHT)
    : '';
}

export function cleanHighlightNote(text: string): string {
  return clean(text, MAX_HIGHLIGHT_NOTE);
}

export function isBookStatus(value: unknown): value is BookStatus {
  return (BOOK_STATUSES as readonly unknown[]).includes(value);
}

export function isReadLevel(value: unknown): value is ReadLevel {
  return (READ_LEVELS as readonly unknown[]).includes(value);
}

export function readDayId(bookId: string, day: DayKey): string {
  return `${bookId}|${day}`;
}

export function normaliseBook(id: unknown, row: Record<string, unknown>): Book | null {
  if (typeof id !== 'string' || !id) return null;
  const title = clean(row.title, MAX_TITLE);
  if (!title) return null;
  return {
    ...(isReadLevel(row.level) ? { level: row.level } : {}),
    id,
    title,
    author: clean(row.author, MAX_AUTHOR),
    status: isBookStatus(row.status) ? row.status : 'reading',
    startedOn: isDayKey(row.startedOn) ? row.startedOn : '',
    finishedOn: isDayKey(row.finishedOn) ? row.finishedOn : '',
    createdAt: typeof row.createdAt === 'number' && Number.isFinite(row.createdAt) ? row.createdAt : 0,
  };
}

export function normaliseHighlight(id: unknown, row: Record<string, unknown>): Highlight | null {
  if (typeof id !== 'string' || !id || typeof row.bookId !== 'string' || !row.bookId || !isDayKey(row.day)) return null;
  const text = cleanHighlight(typeof row.text === 'string' ? row.text : '');
  const note = clean(row.note, MAX_HIGHLIGHT_NOTE);
  if (!text && !note) return null;
  const out: Highlight = { id, bookId: row.bookId, day: row.day, text, note, areaId: typeof row.areaId === 'string' ? row.areaId : '' };
  if (isPeriodKey(row.aim)) out.aim = row.aim;
  if (isDayKey(row.seenOn)) {
    out.seenOn = row.seenOn;
    out.step = typeof row.step === 'number' && Number.isInteger(row.step) && row.step > 0 ? row.step : 0;
  }
  return out;
}

export function normaliseReadDay(row: Record<string, unknown>): ReadDay | null {
  if (typeof row.bookId !== 'string' || !row.bookId || !isDayKey(row.day)) return null;
  const minutes = cleanReadMinutes(row.minutes);
  return { bookId: row.bookId, day: row.day, ...(minutes > 0 ? { minutes } : {}) };
}

export function cleanReadMinutes(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(DAY_MINUTES, Math.max(0, Math.round(value))) : 0;
}

/** Minutes read between two days, both included. */
export function readMinutes(days: Iterable<ReadDay>, from: DayKey, to: DayKey): number {
  let sum = 0;
  for (const d of days) if (d.day >= from && d.day <= to) sum += d.minutes ?? 0;
  return sum;
}

/** Books by status, the ones you're reading first, then the newest. */
export function shelves(books: Book[]): Record<BookStatus, Book[]> {
  const out: Record<BookStatus, Book[]> = { reading: [], later: [], done: [] };
  for (const b of [...books].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))) out[b.status].push(b);
  out.done.sort((a, b) => (b.finishedOn || '').localeCompare(a.finishedOn || ''));
  return out;
}

/** Days with any reading, up to `upTo`, for the pet's reader trait and the streak line. */
export function readingDays(days: Iterable<ReadDay>, upTo: DayKey): Set<DayKey> {
  const out = new Set<DayKey>();
  for (const d of days) if (d.day <= upTo) out.add(d.day);
  return out;
}

/** Books finished in a calendar year. */
export function finishedIn(books: Iterable<Book>, year: string): number {
  let n = 0;
  for (const b of books) if (b.status === 'done' && b.finishedOn.startsWith(year)) n += 1;
  return n;
}
