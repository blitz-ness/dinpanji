/**
 * Free writing, one page a day, in this device's own storage only: it never syncs and is in no export. It is the most
 * private thing here, and years of it would make every sync slower.
 */
import { isDayKey, type DayKey } from '@/core/dates';
import { MAX_PAGE_LENGTH, type Page } from '@/core/reflect/pages';

import { getLocal, removeLocal, setLocal } from './local';

const INDEX = 'pages';
const PREFIX = 'page:';

/** The days with a page, newest first. */
export function pageDays(): DayKey[] {
  try {
    const raw: unknown = JSON.parse(getLocal(INDEX) ?? '[]');
    return Array.isArray(raw) ? raw.filter(isDayKey).sort().reverse() : [];
  } catch {
    return [];
  }
}

export function readPage(day: DayKey): Page {
  return { day, text: getLocal(PREFIX + day) ?? '' };
}

/** Keeps the day's page; an empty one is removed. False when the device refused it. */
export function writePage(day: DayKey, text: string): boolean {
  const days = pageDays();
  if (!text.trim()) {
    removeLocal(PREFIX + day);
    return !days.includes(day) || setLocal(INDEX, JSON.stringify(days.filter((d) => d !== day)));
  }
  if (!setLocal(PREFIX + day, text.slice(0, MAX_PAGE_LENGTH))) return false;
  return days.includes(day) || setLocal(INDEX, JSON.stringify([...days, day]));
}
