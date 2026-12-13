/**
 * Reminders that learn. Each habit's reminder is a small contextual bandit
 * with two independent choices: how far to shift the time the person set
 * (up to 30 minutes either way) and which wording to use. The context is
 * whether the habit was kept on its last due day, since a gentle "don't miss
 * twice" can suit a day after a miss and not a day after a win.
 *
 * Choices are made by Thompson sampling over Beta posteriors. A choice earns
 * a success when the habit is done within three hours after the reminder
 * fires, a failure when it isn't done or only much later, and nothing when it
 * was already done before the reminder, since then the reminder didn't count.
 * Other habits' results for the same choice act as a weak prior, so a new
 * habit starts from what has worked for this person.
 *
 * Everything here is pure; the caller supplies the day's facts and a random
 * source, and keeps the state on the device.
 */
import { addDays, isDayKey, type DayKey } from '../dates';

export const TIME_ARMS = [-30, -15, 0, 15, 30] as const;
export type TimeArm = (typeof TIME_ARMS)[number];

export const WORD_ARMS = ['tiny', 'cue', 'identity', 'why', 'neverTwice', 'start'] as const;
export type WordArm = (typeof WORD_ARMS)[number];

export const CONTEXTS = ['kept', 'missed'] as const;
export type LearnContext = (typeof CONTEXTS)[number];

/** A reminder counts when the habit is done within this long after it fires. */
export const WINDOW_MINUTES = 180;
/** Past days looked at when settling results. */
export const LOOK_BACK_DAYS = 14;
/** How many days of choices are kept. */
const KEEP_DAYS = 30;
/** How much other habits' results count, per result, and at most. */
const POOL_WEIGHT = 0.25;
const POOL_CAP = 6;

/** Successes and failures for one arm. */
export type Tally = [number, number];
type Tallies = Partial<Record<string, Tally>>;

export interface Pick {
  /** The first day this choice is in force. */
  from: DayKey;
  /** The day it was chosen. */
  chosen: DayKey;
  ctx: LearnContext;
  offset: TimeArm;
  word: WordArm;
}

export interface HabitLearning {
  time: Record<LearnContext, Tallies>;
  word: Record<LearnContext, Tallies>;
  picks: Pick[];
  /** The last day whose result is counted. */
  settled: DayKey | null;
}

export interface LearnState {
  habits: Record<string, HabitLearning>;
}

/** What a reminder can say for this habit: wordings need the parts they quote. */
export interface WordingParts {
  cue: string;
  identity: string;
  reason: string;
}

/** What happened on one day, from the caller. */
export interface DayFacts {
  /** True when a reminder for this habit fires on this day. */
  fires: boolean;
  /** True on a rest day or in a gentle season: no result either way. */
  skip: boolean;
  /** True when the habit was done that day. */
  done: boolean;
  /** Minute of the day of the first check-in, when there is one. */
  doneAt: number | null;
}

/** A source of uniform numbers in [0, 1). */
export type Random = () => number;

function emptyLearning(): HabitLearning {
  return { time: { kept: {}, missed: {} }, word: { kept: {}, missed: {} }, picks: [], settled: null };
}

function cleanTallies(v: unknown, arms: readonly (string | number)[]): Tallies {
  const out: Tallies = {};
  if (!v || typeof v !== 'object') return out;
  for (const arm of arms) {
    const t = (v as Record<string, unknown>)[String(arm)];
    if (Array.isArray(t) && t.length === 2 && t.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) {
      out[String(arm)] = [t[0] as number, t[1] as number];
    }
  }
  return out;
}

function cleanPick(v: unknown): Pick | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  if (!isDayKey(p.from) || !isDayKey(p.chosen)) return null;
  if (!CONTEXTS.includes(p.ctx as LearnContext)) return null;
  if (!TIME_ARMS.includes(p.offset as TimeArm)) return null;
  if (!WORD_ARMS.includes(p.word as WordArm)) return null;
  return { from: p.from, chosen: p.chosen, ctx: p.ctx as LearnContext, offset: p.offset as TimeArm, word: p.word as WordArm };
}

/** Reads saved state, repairing anything malformed rather than trusting it. */
export function parseLearnState(raw: string | null): LearnState {
  const state: LearnState = { habits: {} };
  if (!raw) return state;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return state;
  }
  const habits = v && typeof v === 'object' ? (v as { habits?: unknown }).habits : undefined;
  if (!habits || typeof habits !== 'object') return state;
  for (const [id, h] of Object.entries(habits as Record<string, unknown>)) {
    if (!h || typeof h !== 'object') continue;
    const x = h as Record<string, unknown>;
    const time = (x.time ?? {}) as Record<string, unknown>;
    const word = (x.word ?? {}) as Record<string, unknown>;
    state.habits[id] = {
      time: { kept: cleanTallies(time.kept, TIME_ARMS), missed: cleanTallies(time.missed, TIME_ARMS) },
      word: { kept: cleanTallies(word.kept, WORD_ARMS), missed: cleanTallies(word.missed, WORD_ARMS) },
      picks: (Array.isArray(x.picks) ? x.picks : [])
        .map(cleanPick)
        .filter((p): p is Pick => p !== null)
        .sort((a, b) => a.from.localeCompare(b.from)),
      settled: isDayKey(x.settled) ? x.settled : null,
    };
  }
  return state;
}

/** The wordings this habit can use in this context. */
export function wordsFor(parts: WordingParts, ctx: LearnContext): WordArm[] {
  return WORD_ARMS.filter((w) => {
    if (w === 'cue') return parts.cue.trim() !== '';
    if (w === 'identity') return parts.identity.trim() !== '';
    if (w === 'why') return parts.reason.trim() !== '';
    if (w === 'neverTwice') return ctx === 'missed';
    return true;
  });
}

/** The wording used before anything is learned: the cue when there is one. */
export function defaultWord(parts: WordingParts): WordArm {
  return parts.cue.trim() ? 'cue' : 'tiny';
}

/** The choice in force on a day, if any. */
export function pickOn(learning: HabitLearning | undefined, day: DayKey): Pick | null {
  if (!learning) return null;
  let found: Pick | null = null;
  for (const p of learning.picks) {
    if (p.from <= day) found = p;
    else break;
  }
  return found;
}

/** The newest choice, which is what the phone should have scheduled. */
export function latestPick(learning: HabitLearning | undefined): Pick | null {
  return learning?.picks[learning.picks.length - 1] ?? null;
}

/** 1 for a reminder that worked, 0 for one that didn't, null when it tells us nothing. */
export function outcome(facts: DayFacts, fireMinute: number): 0 | 1 | null {
  if (!facts.fires || facts.skip) return null;
  if (!facts.done) return 0;
  if (facts.doneAt === null) return null;
  if (facts.doneAt < fireMinute) return null;
  return facts.doneAt <= fireMinute + WINDOW_MINUTES ? 1 : 0;
}

function bump(tallies: Tallies, arm: string, result: 0 | 1): void {
  const t = tallies[arm] ?? [0, 0];
  tallies[arm] = result ? [t[0] + 1, t[1]] : [t[0], t[1] + 1];
}

/**
 * Counts the results of past days up to yesterday that haven't been counted.
 * `baseMinute` is the reminder time the person set; `facts` describes a day.
 * Returns a new state.
 */
export function settle(
  state: LearnState,
  habitId: string,
  baseMinute: number,
  today: DayKey,
  facts: (day: DayKey) => DayFacts,
): LearnState {
  const current = state.habits[habitId];
  if (!current || current.picks.length === 0) return state;
  const learning: HabitLearning = structuredClone(current);
  const yesterday = addDays(today, -1);
  let day = learning.settled ? addDays(learning.settled, 1) : learning.picks[0]!.from;
  const earliest = addDays(today, -LOOK_BACK_DAYS);
  if (day < earliest) day = earliest;
  for (; day <= yesterday; day = addDays(day, 1)) {
    const pick = pickOn(learning, day);
    if (!pick) continue;
    const result = outcome(facts(day), baseMinute + pick.offset);
    if (result === null) continue;
    bump(learning.time[pick.ctx], String(pick.offset), result);
    bump(learning.word[pick.ctx], pick.word, result);
  }
  if (!learning.settled || learning.settled < yesterday) learning.settled = yesterday;
  return { habits: { ...state.habits, [habitId]: learning } };
}

/** Gamma(shape, 1) by Marsaglia and Tsang, with the boost for shape below 1. */
function gamma(shape: number, random: Random): number {
  if (shape < 1) return gamma(shape + 1, random) * Math.pow(Math.max(random(), 1e-12), 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      // A standard normal from two uniforms (Box-Muller).
      const u1 = Math.max(random(), 1e-12);
      const u2 = random();
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = Math.max(random(), 1e-12);
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

/** A draw from Beta(a, b). */
export function sampleBeta(a: number, b: number, random: Random): number {
  const x = gamma(a, random);
  const y = gamma(b, random);
  return x / (x + y);
}

function pooled(state: LearnState, habitId: string, kind: 'time' | 'word', ctx: LearnContext, arm: string): Tally {
  let s = 0;
  let f = 0;
  for (const [id, h] of Object.entries(state.habits)) {
    if (id === habitId) continue;
    const t = h[kind][ctx][arm];
    if (t) {
      s += t[0];
      f += t[1];
    }
  }
  return [Math.min(POOL_CAP, s * POOL_WEIGHT), Math.min(POOL_CAP, f * POOL_WEIGHT)];
}

function choose<A extends string | number>(
  state: LearnState,
  habitId: string,
  kind: 'time' | 'word',
  ctx: LearnContext,
  arms: readonly A[],
  favourite: A,
  random: Random,
): A {
  const own = state.habits[habitId]?.[kind][ctx] ?? {};
  let best = favourite;
  let bestDraw = -1;
  for (const arm of arms) {
    const key = String(arm);
    const [os, of] = own[key] ?? [0, 0];
    const [ps, pf] = pooled(state, habitId, kind, ctx, key);
    // The person's own choice starts a little ahead, so early days stay close to it.
    const head = arm === favourite ? 1 : 0;
    const draw = sampleBeta(1 + head + os + ps, 1 + of + pf, random);
    if (draw > bestDraw) {
      bestDraw = draw;
      best = arm;
    }
  }
  return best;
}

/**
 * Makes today's choice for a habit, once a day. The choice is in force from
 * today when its reminder is still to come, otherwise from tomorrow. A choice
 * that hasn't started yet is replaced. Returns the state unchanged when
 * today's choice is already made.
 */
export function chooseToday(
  state: LearnState,
  habitId: string,
  parts: WordingParts,
  ctx: LearnContext,
  baseMinute: number,
  today: DayKey,
  nowMinute: number,
  random: Random,
): LearnState {
  const learning = state.habits[habitId] ?? emptyLearning();
  if (latestPick(learning)?.chosen === today) return state;
  const offset = choose(state, habitId, 'time', ctx, TIME_ARMS, 0 as TimeArm, random);
  const words = wordsFor(parts, ctx);
  const word = choose(state, habitId, 'word', ctx, words, defaultWord(parts), random);
  const from = baseMinute + offset > nowMinute ? today : addDays(today, 1);
  const keepFrom = addDays(today, -KEEP_DAYS);
  const kept = learning.picks.filter((p) => p.from < from);
  // Keep a month of choices, plus the one that was in force a month ago.
  const older = kept.filter((p) => p.from < keepFrom);
  const pruned = [...older.slice(-1), ...kept.filter((p) => p.from >= keepFrom)];
  const next: HabitLearning = { ...learning, picks: [...pruned, { from, chosen: today, ctx, offset, word }] };
  return { habits: { ...state.habits, [habitId]: next } };
}

/** Drops habits that no longer exist. */
export function forgetMissing(state: LearnState, habitIds: ReadonlySet<string>): LearnState {
  const habits = Object.fromEntries(Object.entries(state.habits).filter(([id]) => habitIds.has(id)));
  return Object.keys(habits).length === Object.keys(state.habits).length ? state : { habits };
}

/** How sure the bandit is about its best time and wording, for showing the person. */
export function bestSoFar(learning: HabitLearning | undefined): { offset: TimeArm; word: WordArm; days: number } | null {
  if (!learning) return null;
  const merge = (k: 'time' | 'word') => {
    const all: Record<string, Tally> = {};
    for (const ctx of CONTEXTS) {
      for (const [arm, t] of Object.entries(learning[k][ctx])) {
        if (!t) continue;
        const a = all[arm] ?? [0, 0];
        all[arm] = [a[0] + t[0], a[1] + t[1]];
      }
    }
    return all;
  };
  const times = merge('time');
  const words = merge('word');
  const days = Object.values(times).reduce((n, t) => n + t[0] + t[1], 0);
  if (days === 0) return null;
  const mean = (t: Tally) => (t[0] + 1) / (t[0] + t[1] + 2);
  const top = (all: Record<string, Tally>) => Object.entries(all).sort((a, b) => mean(b[1]) - mean(a[1]))[0]![0];
  return { offset: Number(top(times)) as TimeArm, word: top(words) as WordArm, days };
}
