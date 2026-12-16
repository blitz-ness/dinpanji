import type { DaySummary } from '../habits/stats';
import type { DayKey } from '../dates';

export interface DayPlanet {
  day: DayKey;
  done: number;
  planned: number;
  /** 0 to 1: how much of the day was done. Every planet counts, the small ones too. */
  share: number;
  /** From -1 to 1, with today in the middle and older days further out. */
  x: number;
  y: number;
}

const GOLDEN = (137.508 * Math.PI) / 180;

/**
 * Every day with something done, as a planet, newest first. A day with nothing done is left out
 * and never shown as a gap: the galaxy only ever grows.
 */
export function galaxyOf(days: readonly DaySummary[]): DayPlanet[] {
  const lived = days.filter((d) => d.done > 0).reverse();
  // Always spread as if for a full month, so the first planets sit close around the middle.
  const reach = Math.sqrt(Math.max(lived.length, 24));
  return lived.map((d, i) => {
    const r = Math.sqrt(i) / reach;
    return {
      day: d.day,
      done: d.done,
      planned: d.planned,
      share: Math.min(1, d.done / Math.max(1, d.planned)),
      x: r * Math.cos(i * GOLDEN),
      y: r * Math.sin(i * GOLDEN),
    };
  });
}
