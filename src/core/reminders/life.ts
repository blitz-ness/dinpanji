/**
 * When to ask about the Life areas. Nobody sets a time for these: the app starts from a sensible
 * moment in the person's own day and moves to when they really log, with weekdays and days off
 * apart. An ask that is ignored makes that time less likely and the area quieter, until they log
 * again. Everything here is pure; the state stays on the device, as the asks are its own.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';

/** One for each Life area, except that attention has two: the phone time you mean to have, and how it went. */
export const LIFE_KEYS = [
  'dayLog',
  'plan',
  'intention',
  'body',
  'attention',
  'reading',
  'people',
  'reflect',
  'money',
  'compass',
  'balance',
] as const;
export type LifeKey = (typeof LIFE_KEYS)[number];

/** The most asks in a day, over all areas. */
export const MAX_A_DAY = 3;
/** At least this long between two asks, in minutes. */
export const ASK_GAP = 90;
/** An ask stands this long: on Today, and before it counts as ignored. */
export const ASK_WINDOW = 180;
/** How far ahead asks are scheduled, for someone who doesn't open the app. */
export const PLAN_DAYS = 7;
const KEEP_DAYS = 60;
const STEP = 15;
/** How far one logged time reaches, in minutes. */
const SPREAD = 45;
/** The starting moment counts as this many logs. */
const START_WEIGHT = 1.5;
const IGNORED_WEIGHT = 0.6;
/** A log on a day off says this much about a working day, and the other way round. */
const OTHER_DAYS = 0.3;
const HALF_LIFE = 21;
/** Days of quiet after this many ignored asks in a row. */
const WAIT = [0, 0, 1, 2, 4, 7, 14] as const;

/** Days from one ask to the next for what isn't logged daily. */
const EVERY: Partial<Record<LifeKey, number>> = { intention: 2, people: 3, money: 2, balance: 2, compass: 7 };

export interface LifeAsk {
  key: LifeKey;
  day: DayKey;
  minute: number;
  /** False when no notification could go out, so being left alone says nothing. */
  sent: boolean;
}

export interface LifeState {
  /** The minute of the day each area was first logged on a day. */
  logs: Partial<Record<LifeKey, Record<DayKey, number>>>;
  asks: LifeAsk[];
}

export interface LifeTopic {
  key: LifeKey;
  /** There is something to log on this day, and it isn't logged yet. */
  due: (day: DayKey) => boolean;
  done: (day: DayKey) => boolean;
}

export interface LifeDay {
  today: DayKey;
  /** The minute of the day now. */
  now: number;
  /** When the person gets up and goes to bed, in minutes of the day. */
  wake: number;
  sleep: number;
  isOff: (day: DayKey) => boolean;
  /** A gentle season: no asks at all. */
  isQuiet: (day: DayKey) => boolean;
  /** Meetings and focus sessions, in minutes of the day. */
  busy: (day: DayKey) => readonly { start: number; end: number }[];
  /** Notifications are allowed. */
  canSend: boolean;
}

const isMinute = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 24 * 60;

/** Reads saved state, dropping anything malformed. */
export function parseLifeState(raw: string | null): LifeState {
  const state: LifeState = { logs: {}, asks: [] };
  let v: { logs?: unknown; asks?: unknown } | null;
  try {
    v = JSON.parse(raw ?? 'null') as typeof v;
  } catch {
    return state;
  }
  if (!v || typeof v !== 'object') return state;
  const logs = v.logs && typeof v.logs === 'object' ? (v.logs as Record<string, unknown>) : {};
  for (const key of LIFE_KEYS) {
    const days = logs[key];
    if (!days || typeof days !== 'object') continue;
    state.logs[key] = Object.fromEntries(Object.entries(days).filter(([day, minute]) => isDayKey(day) && isMinute(minute)));
  }
  for (const a of Array.isArray(v.asks) ? (v.asks as Partial<LifeAsk>[]) : []) {
    if (a && LIFE_KEYS.includes(a.key as LifeKey) && isDayKey(a.day) && isMinute(a.minute)) {
      state.asks.push({ key: a.key as LifeKey, day: a.day, minute: a.minute, sent: a.sent === true });
    }
  }
  return state;
}

/** Remembers when an area was logged. Only the first time that day counts. */
export function noteLog(state: LifeState, key: LifeKey, day: DayKey, minute: number): LifeState {
  if (state.logs[key]?.[day] !== undefined) return state;
  const oldest = addDays(day, -KEEP_DAYS);
  const kept = Object.entries(state.logs[key] ?? {}).filter(([d]) => d >= oldest);
  return { ...state, logs: { ...state.logs, [key]: { ...Object.fromEntries(kept), [day]: minute } } };
}

/** The part of the day asks may fall in. Someone up past midnight is asked until a quarter to. */
function awake({ wake, sleep }: Pick<LifeDay, 'wake' | 'sleep'>): { from: number; to: number } {
  const to = sleep > wake ? Math.min(sleep - 15, 23 * 60 + 45) : 23 * 60 + 45;
  return { from: Math.min(wake + 15, to), to };
}

/** Where each area starts, before anything is learned. */
function startAt(key: LifeKey, { from, to }: { from: number; to: number }): number {
  const at: Record<LifeKey, number> = {
    plan: from + 15,
    intention: from + 120,
    dayLog: from + 120,
    compass: from + 240,
    people: from + (to - from) * 0.65,
    balance: from + (to - from) * 0.65,
    body: from + (to - from) * 0.74,
    money: to - 180,
    attention: to - 90,
    reflect: to - 90,
    reading: to - 60,
  };
  return at[key];
}

/** The best minute to ask about an area on a day. */
export function bestMinute(state: LifeState, topic: LifeTopic, day: DayKey, at: LifeDay): number {
  const { from, to } = awake(at);
  const off = at.isOff(day);
  const weigh = (d: DayKey) => Math.pow(0.5, Math.max(0, daysBetween(d, day)) / HALF_LIFE) * (at.isOff(d) === off ? 1 : OTHER_DAYS);
  const marks = [
    { minute: startAt(topic.key, { from, to }), weight: START_WEIGHT },
    ...Object.entries(state.logs[topic.key] ?? {}).map(([d, minute]) => ({ minute, weight: weigh(d) })),
    ...state.asks
      .filter((a) => a.key === topic.key && wasIgnored(a, topic, at))
      .map((a) => ({ minute: a.minute, weight: -IGNORED_WEIGHT * weigh(a.day) })),
  ];
  let best = from;
  let top = -Infinity;
  for (let m = Math.ceil(from / STEP) * STEP; m <= to; m += STEP) {
    const score = marks.reduce((sum, x) => sum + x.weight * Math.exp(-((m - x.minute) ** 2) / (2 * SPREAD ** 2)), 0);
    if (score > top + 1e-9) {
      top = score;
      best = m;
    }
  }
  return best;
}

/** It went out, its time is over and nothing was logged that day. */
function wasIgnored(ask: LifeAsk, topic: LifeTopic, { today, now }: LifeDay): boolean {
  const over = ask.day < today || (ask.day === today && ask.minute + ASK_WINDOW <= now);
  return ask.sent && over && !topic.done(ask.day);
}

/** Ignored asks in a row up to now; logging anything since starts it over. */
function ignoredInARow(state: LifeState, topic: LifeTopic, at: LifeDay): number {
  const lastLog = Object.keys(state.logs[topic.key] ?? {})
    .sort()
    .at(-1);
  let n = 0;
  const asks = state.asks.filter((a) => a.key === topic.key && a.sent).sort((a, b) => (a.day < b.day ? 1 : -1));
  for (const ask of asks) {
    if (topic.done(ask.day) || (lastLog && lastLog >= ask.day)) break;
    if (wasIgnored(ask, topic, at)) n += 1;
  }
  return n;
}

/**
 * Plans the asks for today and the days ahead. Those already made stay; the rest are planned
 * again, so an area logged in the meantime is no longer asked about. Days ahead are planned as if
 * nobody answers, which thins the asks out for someone who is away.
 */
export function planAsks(state: LifeState, topics: readonly LifeTopic[], at: LifeDay): LifeState {
  const { today, now } = at;
  const oldest = addDays(today, -KEEP_DAYS);
  const asks = state.asks.filter((a) => a.day >= oldest && (a.day < today || (a.day === today && a.minute <= now)));
  const { to } = awake(at);
  const made = { ...state, asks: [...asks] };

  const lines = topics.map((topic) => {
    const mine = asks.filter((a) => a.key === topic.key);
    const answered = mine.filter((a) => topic.done(a.day)).length;
    return {
      topic,
      last:
        mine
          .map((a) => a.day)
          .sort()
          .at(-1) ?? null,
      ignored: ignoredInARow(made, topic, at),
      rate: (answered + 1) / (mine.filter((a) => a.sent).length + 2),
    };
  });

  for (let i = 0; i < PLAN_DAYS; i++) {
    const day = addDays(today, i);
    if (at.isQuiet(day)) continue;
    const taken = asks.filter((a) => a.day === day).map((a) => a.minute);
    const since = (last: DayKey | null) => (last ? daysBetween(last, day) : PLAN_DAYS);
    const ready = lines
      .filter(({ topic, last, ignored }) => {
        const gap = Math.max(EVERY[topic.key] ?? 1, (WAIT[Math.min(ignored, WAIT.length - 1)] ?? 0) + 1);
        return since(last) >= gap && topic.due(day);
      })
      // What gets answered goes first, and whatever has waited longest moves up.
      .map((line) => ({ line, worth: line.rate * (1 + since(line.last) / 2) }))
      .sort((a, b) => b.worth - a.worth);
    for (const { line } of ready) {
      if (taken.length >= MAX_A_DAY) break;
      let minute = bestMinute(made, line.topic, day, at);
      for (const span of [...at.busy(day)].sort((a, b) => a.start - b.start)) {
        if (minute >= span.start && minute < span.end) minute = Math.ceil(span.end / STEP) * STEP;
      }
      // Its moment has only just passed: no notification, but Today can still ask.
      const late = day === today && minute <= now;
      if (minute > to || (late && minute + ASK_WINDOW <= now)) continue;
      if (taken.some((m) => Math.abs(m - minute) < ASK_GAP)) continue;
      taken.push(minute);
      asks.push({ key: line.topic.key, day, minute, sent: at.canSend && !late });
      line.last = day;
      line.ignored += 1;
    }
  }
  return { ...state, asks: asks.sort((a, b) => (a.day === b.day ? a.minute - b.minute : a.day < b.day ? -1 : 1)) };
}

/** What Today asks about right now: the latest ask that still stands and still needs an answer. */
export function askNow(state: LifeState, topics: readonly LifeTopic[], today: DayKey, now: number): LifeKey | null {
  const standing = state.asks.filter((a) => a.day === today && a.minute <= now && now < a.minute + ASK_WINDOW);
  return standing.reverse().find((a) => topics.some((t) => t.key === a.key && t.due(today)))?.key ?? null;
}

/** Days an area was logged with the time known, which is what the learning stands on. */
export function logCount(state: LifeState, key: LifeKey): number {
  return Object.keys(state.logs[key] ?? {}).length;
}
