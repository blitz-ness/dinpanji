import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { dateOf, type DayKey } from '@/core/dates';

const LOCALES: Record<string, string> = { en: 'en-GB', bn: 'bn-BD' };

function safe<T>(make: () => T, fallback: T): T {
  try {
    return make();
  } catch {
    return fallback;
  }
}

export interface Formatters {
  locale: string;
  number: (n: number) => string;
  /** A number with no grouping, for years: "2026", "২০২৬". */
  digits: (n: number) => string;
  percent: (fraction: number) => string;
  /** "Saturday, 12 December" */
  longDate: (day: DayKey) => string;
  /** "12 Dec" */
  shortDate: (day: DayKey) => string;
  /** Short weekday name, 0 = Sunday. */
  weekdayName: (index: number) => string;
  /** "07:30" shown in the person's language. */
  time: (hour: number, minute: number) => string;
}

/** Numbers, dates and times in the current language, with Bangla digits in Bangla. */
export function useFormat(): Formatters {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  return useMemo(() => {
    const locale = LOCALES[lang] ?? 'en-GB';
    const num = safe(() => new Intl.NumberFormat(locale), null);
    const plain = safe(() => new Intl.NumberFormat(locale, { useGrouping: false }), null);
    const pct = safe(() => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }), null);
    const long = safe(() => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }), null);
    const short = safe(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }), null);
    const wd = safe(() => new Intl.DateTimeFormat(locale, { weekday: 'short' }), null);
    const number = (n: number) => num?.format(n) ?? String(n);
    const two = (n: number) => (n < 10 ? `${number(0)}${number(n)}` : number(n));
    return {
      locale,
      number,
      digits: (n) => plain?.format(n) ?? String(n),
      percent: (f) => pct?.format(f) ?? `${Math.round(f * 100)}%`,
      longDate: (day) => long?.format(dateOf(day)) ?? day,
      shortDate: (day) => short?.format(dateOf(day)) ?? day,
      // 2023-01-01 was a Sunday.
      weekdayName: (index) => wd?.format(new Date(2023, 0, 1 + index, 12)) ?? String(index),
      time: (hour, minute) => `${two(hour)}:${two(minute)}`,
    };
  }, [lang]);
}

/** A length of time in minutes: "7 h 30 min", "7 h" or "45 min", in the person's language. */
export function useDuration(): (minutes: number) => string {
  const { t } = useTranslation();
  const f = useFormat();
  return (minutes) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    if (h === 0) return t('focus.m', { m: f.number(m) });
    return m === 0 ? t('focus.h', { h: f.number(h) }) : t('focus.hm', { h: f.number(h), m: f.number(m) });
  };
}

/** Minutes after midnight as a time, "20:30". */
export function useClock(): (minutes: number) => string {
  const f = useFormat();
  return (minutes) => f.time(Math.floor(minutes / 60) % 24, minutes % 60);
}
