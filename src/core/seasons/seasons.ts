/**
 * The six seasons of Bangladesh (ষড়ঋতু), two Bengali months each, on the
 * revised calendar used since 2019: Pohela Boishakh is always 14 April, the
 * first six months have 31 days, Falgun 29 (30 in a leap year) and the rest
 * 30. So each season starts on the same Gregorian date every year:
 *
 * grishmo 14 Apr, borsha 15 Jun, shorot 16 Aug, hemonto 17 Oct,
 * sheet 16 Dec, boshonto 14 Feb.
 *
 * At the turn of a season the app offers a short look back, a rhythm slower
 * than a week and kinder than a year (Wintering, Four Thousand Weeks).
 */
import { addDays, daysBetween, type DayKey } from '../dates';

export const SEASONS = ['grishmo', 'borsha', 'shorot', 'hemonto', 'sheet', 'boshonto'] as const;
export type Season = (typeof SEASONS)[number];

/** Month and day each season starts, in the order of the Bengali year. */
const STARTS: Record<Season, string> = {
  grishmo: '04-14',
  borsha: '06-15',
  shorot: '08-16',
  hemonto: '10-17',
  sheet: '12-16',
  boshonto: '02-14',
};

/** How many days after a season starts the look back is offered. */
export const LOOK_BACK_DAYS = 10;

export interface SeasonSpan {
  season: Season;
  /** "2026-hemonto": the Gregorian year the season started in, and its name. */
  key: string;
  from: DayKey;
  /** The last day, inclusive. */
  to: DayKey;
}

function startIn(year: number, season: Season): DayKey {
  return `${year}-${STARTS[season]}` as DayKey;
}

/** All season starts from the year before to the year after, oldest first. */
function startsAround(year: number): { season: Season; from: DayKey }[] {
  const out: { season: Season; from: DayKey }[] = [];
  for (const y of [year - 1, year, year + 1]) for (const s of SEASONS) out.push({ season: s, from: startIn(y, s) });
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

/** The season a day falls in. */
export function seasonOf(day: DayKey): SeasonSpan {
  const starts = startsAround(Number(day.slice(0, 4)));
  let i = starts.length - 1;
  while (i > 0 && (starts[i]?.from ?? '') > day) i -= 1;
  const cur = starts[i]!;
  const next = starts[i + 1]!;
  return { season: cur.season, key: `${cur.from.slice(0, 4)}-${cur.season}`, from: cur.from, to: addDays(next.from, -1) };
}

/** The season before the one a day falls in. */
export function previousSeason(day: DayKey): SeasonSpan {
  return seasonOf(addDays(seasonOf(day).from, -1));
}

/** The season that just ended, while its look back is still offered; null at other times. */
export function lookBackDue(day: DayKey): SeasonSpan | null {
  const now = seasonOf(day);
  return daysBetween(now.from, day) < LOOK_BACK_DAYS ? previousSeason(day) : null;
}

/** How many days are left in the season, today counted. */
export function daysLeftInSeason(day: DayKey): number {
  return daysBetween(day, seasonOf(day).to) + 1;
}
