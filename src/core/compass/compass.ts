/**
 * The life compass: up to six areas of life (First Things First), and one
 * aim for the year and one for the quarter, each "the one thing that would
 * make everything else easier" (The ONE Thing: goal-setting to the now).
 * Habits can be linked to an area, so each area shows how the week went.
 */
import { addDays, type DayKey } from '../dates';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import type { Habit } from '../habits/types';

export const MAX_AREAS = 6;
export const MAX_AREA_NAME = 24;
export const MAX_AREA_EMOJI = 8;
export const MAX_AIM_LENGTH = 120;
export const DEFAULT_AREA_EMOJI = '🧭';

export interface LifeArea {
  id: string;
  name: string;
  /** One emoji or symbol, shown before the name. */
  emoji: string;
  order: number;
}

export type AimKind = 'year' | 'quarter';

export interface Aim {
  /** "2026" for a year, "2026-Q4" for a quarter. Also the row id. */
  period: string;
  text: string;
  /** The area it serves, or '' for none. */
  areaId: string;
  /** When it was marked reached, in milliseconds, or 0 while open. */
  doneAt: number;
}

const YEAR = /^\d{4}$/;
const QUARTER = /^(\d{4})-Q([1-4])$/;

export function yearKey(day: DayKey): string {
  return day.slice(0, 4);
}

export function quarterKey(day: DayKey): string {
  const month = Number(day.slice(5, 7));
  return `${day.slice(0, 4)}-Q${Math.floor((month - 1) / 3) + 1}`;
}

export function periodKey(kind: AimKind, day: DayKey): string {
  return kind === 'year' ? yearKey(day) : quarterKey(day);
}

export function isPeriodKey(value: unknown): value is string {
  return typeof value === 'string' && (YEAR.test(value) || QUARTER.test(value));
}

export function periodKind(period: string): AimKind {
  return YEAR.test(period) ? 'year' : 'quarter';
}

/** First and last day of a year or quarter key. */
export function periodBounds(period: string): { start: DayKey; end: DayKey } {
  const q = QUARTER.exec(period);
  if (q) {
    const year = Number(q[1]);
    const first = (Number(q[2]) - 1) * 3 + 1;
    const start = `${year}-${String(first).padStart(2, '0')}-01`;
    const next = first + 3 > 12 ? `${year + 1}-01-01` : `${year}-${String(first + 3).padStart(2, '0')}-01`;
    return { start, end: addDays(next, -1) };
  }
  return { start: `${period}-01-01`, end: `${period}-12-31` };
}

/** Days left in the period, today included. */
export function daysLeft(period: string, today: DayKey): number {
  const { end } = periodBounds(period);
  if (today > end) return 0;
  let n = 0;
  for (let d = today; d <= end; d = addDays(d, 1)) n += 1;
  return n;
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function cleanAreaName(value: string): string {
  return oneLine(value).slice(0, MAX_AREA_NAME);
}

export function cleanAimText(value: string): string {
  return oneLine(value).slice(0, MAX_AIM_LENGTH);
}

/** The first symbol typed, so "🏃‍♀️ run" keeps the runner. */
export function cleanEmoji(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return DEFAULT_AREA_EMOJI;
  const Segmenter = (
    Intl as { Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => { segment(s: string): Iterable<{ segment: string }> } }
  ).Segmenter;
  let first = Array.from(trimmed)[0] ?? DEFAULT_AREA_EMOJI;
  if (Segmenter) {
    for (const part of new Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed)) {
      first = part.segment;
      break;
    }
  }
  return first.length <= MAX_AREA_EMOJI ? first : DEFAULT_AREA_EMOJI;
}

export function normaliseArea(id: unknown, row: Record<string, unknown>): LifeArea | null {
  if (typeof id !== 'string' || !id) return null;
  const name = typeof row.name === 'string' ? cleanAreaName(row.name) : '';
  if (!name) return null;
  const emoji = typeof row.emoji === 'string' ? cleanEmoji(row.emoji) : DEFAULT_AREA_EMOJI;
  const order = typeof row.order === 'number' && Number.isFinite(row.order) ? row.order : 0;
  return { id, name, emoji, order };
}

export function normaliseAim(period: unknown, row: Record<string, unknown>): Aim | null {
  if (!isPeriodKey(period)) return null;
  const text = typeof row.text === 'string' ? cleanAimText(row.text) : '';
  if (!text) return null;
  const areaId = typeof row.areaId === 'string' ? row.areaId : '';
  const doneAt = typeof row.doneAt === 'number' && Number.isFinite(row.doneAt) && row.doneAt > 0 ? row.doneAt : 0;
  return { period, text, areaId, doneAt };
}

export function sortAreas(areas: LifeArea[]): LifeArea[] {
  return [...areas].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export interface AreaWeek {
  area: LifeArea;
  /** Linked habits that are still in use. */
  habits: Habit[];
  /** Habit-days done in the last 7 days, today included. */
  done: number;
  /** Days in the last 7 with at least one linked habit done. */
  activeDays: number;
}

/**
 * How each area's habits went over the last seven days. Links to removed
 * areas or archived habits are ignored, so nothing breaks when they go.
 */
export function areaWeeks(
  areas: LifeArea[],
  habits: Habit[],
  links: Map<string, string>,
  logs: Map<string, HabitLog>,
  today: DayKey,
): AreaWeek[] {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return sortAreas(areas).map((area) => {
    const linked = habits.filter((h) => !h.archived && links.get(h.id) === area.id);
    let done = 0;
    let active = 0;
    for (const day of days) {
      let any = false;
      for (const h of linked) {
        if (h.kind === 'avoid' || day < h.startDay) continue;
        if (isDoneOn(h, logFor(logs, h.id), day)) {
          done += 1;
          any = true;
        }
      }
      if (any) active += 1;
    }
    return { area, habits: linked, done, activeDays: active };
  });
}

/** The aim for a period, if one is set. */
export function aimFor(aims: Aim[], period: string): Aim | null {
  return aims.find((a) => a.period === period) ?? null;
}
