/**
 * Free writing (The Artist's Way's morning pages): no question, no goal, whatever comes. One page a day.
 */
import type { DayKey } from '../dates';

/** About three handwritten pages, and then some. */
export const MAX_PAGE_LENGTH = 12_000;

export interface Page {
  day: DayKey;
  text: string;
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** The first words of a page, for the list. */
export function pageStart(text: string, max = 60): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${space > 0 ? cut.slice(0, space) : cut}…`;
}
