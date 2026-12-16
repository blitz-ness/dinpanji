/** What there is to log in each Life area on a day, for the questions in life.ts. */
import type { AttentionDay } from '../attention/attention';
import { checkState, type BurnoutCheck } from '../balance/cbi';
import type { Move } from '../body/body';
import { aimFor, quarterKey, type Aim } from '../compass/compass';
import { dateOf, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { monthDue, type MoneyMonth, type MonthKey } from '../money/money';
import { goneQuiet, type Contact, type Person } from '../people/people';
import type { PlanItem } from '../plan/plan';
import type { ReadDay } from '../reading/reading';
import type { Reflection } from '../reflect/reflect';
import type { LifeKey, LifeTopic } from './life';

export interface LifeFacts {
  dayLogs: readonly DayLog[];
  plan: readonly PlanItem[];
  moves: readonly Move[];
  /** Planned rest from exercise. */
  restDays: ReadonlySet<DayKey>;
  attention: readonly AttentionDay[];
  readDays: readonly ReadDay[];
  people: readonly Person[];
  contacts: readonly Contact[];
  reflections: readonly Reflection[];
  months: readonly MoneyMonth[];
  aims: readonly Aim[];
  checks: readonly BurnoutCheck[];
}

const NO_MONTHS: ReadonlySet<MonthKey> = new Set();

/** Every question, whether its area is on or not. */
export function lifeTopics(x: LifeFacts): LifeTopic[] {
  const days = (rows: readonly { day: string }[]) => new Set(rows.map((r) => r.day));
  const mood = days(x.dayLogs.filter((d) => d.mood > 0));
  const planned = days(x.plan);
  const moved = days(x.moves);
  const meant = days(x.attention.filter((a) => a.phoneLimit > 0));
  const told = days(x.attention.filter((a) => a.kept !== 0));
  const read = days(x.readDays);
  const inTouch = days(x.contacts);
  const answered = days(x.reflections);
  const months = new Set(x.months.map((m) => m.month));
  const checked = days(x.checks);
  const aimed = (day: DayKey) => aimFor([...x.aims], quarterKey(day)) !== null;
  const topic = (key: LifeKey, done: (day: DayKey) => boolean, waits: (day: DayKey) => boolean = () => true): LifeTopic => ({
    key,
    done,
    due: (day) => !done(day) && waits(day),
  });
  return [
    topic('dayLog', (d) => mood.has(d)),
    topic('plan', (d) => planned.has(d)),
    topic('intention', (d) => meant.has(d)),
    topic(
      'body',
      (d) => moved.has(d),
      (d) => !x.restDays.has(d),
    ),
    topic(
      'attention',
      (d) => told.has(d),
      (d) => meant.has(d),
    ),
    topic('reading', (d) => read.has(d)),
    topic(
      'people',
      (d) => inTouch.has(d),
      (d) => goneQuiet(x.people, x.contacts, d).length > 0,
    ),
    topic('reflect', (d) => answered.has(d)),
    topic(
      'money',
      (d) => monthDue(d, NO_MONTHS) !== null && monthDue(d, months) === null,
      (d) => monthDue(d, months) !== null,
    ),
    topic('compass', aimed),
    topic(
      'balance',
      (d) => checked.has(d),
      (d) => checkState(x.checks, d).due,
    ),
  ];
}

/** The part of these stretches of time, in milliseconds, that falls on a day, in minutes of that day. */
export function busyOn(spans: readonly { start: number; end: number }[], day: DayKey): { start: number; end: number }[] {
  const noon = dateOf(day);
  const midnight = new Date(noon.getFullYear(), noon.getMonth(), noon.getDate()).getTime();
  return spans.flatMap((s) => {
    const start = Math.max(0, Math.floor((s.start - midnight) / 60_000));
    const end = Math.min(24 * 60, Math.ceil((s.end - midnight) / 60_000));
    return end > start ? [{ start, end }] : [];
  });
}
