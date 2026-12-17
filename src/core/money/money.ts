/**
 * Money, lightly: a few money habits to tick off and one short look back
 * each month (Your Money or Your Life, The Psychology of Money, I Will Teach
 * You to Be Rich). No bank linking and no budgets: just what was worth it,
 * what wasn't, and one change. The one amount, your pay, stays on the device
 * and only turns a price into hours of work.
 */
import { isDayKey, type DayKey } from '../dates';
import type { Schedule } from '../habits/types';

export const MAX_MONEY_TEXT = 200;
/** A month's look back is offered from the last two days of the month through the first seven of the next. */
export const OFFER_LAST_DAYS = 2;
export const OFFER_FIRST_DAYS = 7;

export const MONEY_HABITS = [
  { key: 'track', emoji: '🧾', schedule: { type: 'daily' } },
  { key: 'wait', emoji: '⏳', schedule: { type: 'daily' } },
  { key: 'nospend', emoji: '🚫', schedule: { type: 'perWeek', times: 2 } },
  { key: 'review', emoji: '🔎', schedule: { type: 'perWeek', times: 1 } },
  { key: 'save', emoji: '🏦', schedule: { type: 'perMonth', times: 1 } },
] as const satisfies readonly { key: string; emoji: string; schedule: Schedule }[];

export type MonthKey = string;

export interface MoneyMonth {
  month: MonthKey;
  /** Money that was well spent. */
  well: string;
  /** Money I'd rather have back. */
  regret: string;
  /** One change for next month. */
  change: string;
}

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function monthOf(day: DayKey): MonthKey {
  return day.slice(0, 7);
}

export function previousMonth(month: MonthKey): MonthKey {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, '0')}`;
}

function lastDayOf(month: MonthKey): number {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export function cleanMoneyText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_MONEY_TEXT);
}

export function normaliseMoneyMonth(month: unknown, row: Record<string, unknown>): MoneyMonth | null {
  if (!isMonthKey(month)) return null;
  const read = (v: unknown) => (typeof v === 'string' ? cleanMoneyText(v) : '');
  const out = { month, well: read(row.well), regret: read(row.regret), change: read(row.change) };
  return out.well || out.regret || out.change ? out : null;
}

/**
 * The month whose look back is due on `today`, or null: this month in its
 * last two days, last month in the first week, unless it is already written.
 */
export function monthDue(today: DayKey, done: ReadonlySet<MonthKey>): MonthKey | null {
  if (!isDayKey(today)) return null;
  const month = monthOf(today);
  const date = Number(today.slice(8, 10));
  let due: MonthKey | null = null;
  if (date > lastDayOf(month) - OFFER_LAST_DAYS) due = month;
  else if (date <= OFFER_FIRST_DAYS) due = previousMonth(month);
  return due && !done.has(due) ? due : null;
}

/** What a month of work brings home, and the hours it takes with the way there and back. */
export interface Pay {
  month: number;
  hours: number;
}

const MAX_HOURS = 24 * 31;

/** An amount as people type it: "1,50,000", "৳ 2500.50", "২৫০০". 0 when it isn't one. */
export function parseAmount(text: string): number {
  const plain = text.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s৳$€£₹]/g, '');
  const n = /^\d*\.?\d+$/.test(plain) ? Number(plain) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function normalisePay(value: unknown): Pay | null {
  const v = value as Partial<Pay> | null;
  if (typeof v !== 'object' || v === null) return null;
  const { month, hours } = v;
  if (typeof month !== 'number' || !Number.isFinite(month) || month <= 0) return null;
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0 || hours > MAX_HOURS) return null;
  return { month, hours };
}

/** Minutes of work a price costs (Your Money or Your Life: money is life energy). At least one for anything that isn't free. */
export function lifeMinutes(price: number, pay: Pay): number {
  return price > 0 ? Math.max(1, Math.round((price / pay.month) * pay.hours * 60)) : 0;
}
