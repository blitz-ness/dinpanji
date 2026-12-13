/**
 * Slip prediction: how likely each habit is to be missed today, learned on
 * the phone from the person's own history. It is a small logistic regression
 * (the kind used in "What can machine learning teach us about habit
 * formation?", PNAS 2023, where days since the last time and the weekday
 * were the strongest signals), trained afresh each day on the last twelve
 * weeks of daily and weekday habits. It only speaks when it has enough
 * history and has proved better than a coin toss on the last two weeks, and
 * every prediction comes with the reasons that pushed it up, so it can
 * always explain itself.
 *
 * It starts from research rather than from nothing (ADR 0035): the starting
 * weights follow the direction and rough size of effects reported in
 * studies, training pulls toward them in place of zero (so a few weeks of
 * your own data tune them rather than replace them), and before there is
 * enough history to check a learned model, the research model alone may
 * speak, with a higher bar.
 */
import { addDays, daysBetween, weekday, type DayKey } from '../dates';
import type { DayLog } from '../daylog/daylog';
import { isDoneOn, logFor, type HabitLog } from '../habits/log';
import { hasFixedDays, isPlannedOn } from '../habits/schedule';
import type { Habit } from '../habits/types';
import { bodyState, LATE_MINUTES, strained, type DaySignals } from '../signals/signals';
import { SHARED } from './shared';
import { solve } from './solve';

/** Days of history the model learns from. */
export const TRAIN_DAYS = 84;
/** The most recent days held back to check the model before trusting it. */
export const CHECK_DAYS = 14;
/** History needed before the model says anything. */
export const MIN_HISTORY_DAYS = 21;
export const MIN_SAMPLES = 60;
/** How well the model must rank the held-back days (0.5 is a coin toss). */
export const MIN_AUC = 0.65;
/** A habit is called at risk from this chance of a miss. */
export const RISK_AT = 0.6;
/** History (days since the first usable day) before the research model alone may speak. */
export const COLD_START_DAYS = 7;
/** The higher bar for the research model alone, since it hasn't been checked on you. */
export const PRIOR_RISK_AT = 0.7;
/** How firmly each weight is held near research (a prior standard deviation of 1 in log-odds); your history outweighs it as it grows. */
export const PRIOR_PRECISION = 1;

export const FEATURES = [
  'gap',
  'missedYesterday',
  'rate7',
  'rate28',
  'tinyShare',
  'shortSleep',
  'lowEnergy',
  'lateNight',
  'strained',
  'sun',
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
] as const;
export type Feature = (typeof FEATURES)[number];
/** Features that can be named to the person as a reason. */
export const REASONS = ['gap', 'missedYesterday', 'rate7', 'shortSleep', 'lowEnergy', 'lateNight', 'strained', 'weekday'] as const;
export type Reason = (typeof REASONS)[number];

/**
 * Starting weights, in log-odds of a miss, from research (ADR 0035): days since the last time, yesterday's miss and
 * recent consistency (Buyalskaya et al., PNAS 2023), short sleep and low energy (sleep loss weakens next-day self-control,
 * Barnes 2012), late-night phone use (Lanaj, Johnson and Barnes 2014) and a strained body (lower HRV under stress, Kim et
 * al. 2018). Weekend days start a little riskier and Monday a little safer (the "fresh start" effect, Dai, Milkman and
 * Riis 2014). They set the direction and rough size; your history sets the rest.
 */
export const SLIP_PRIOR: Readonly<Record<Feature, number>> = {
  gap: 0.6,
  missedYesterday: 0.8,
  rate7: -1.5,
  rate28: -1.5,
  tinyShare: -0.2,
  shortSleep: 0.4,
  lowEnergy: 0.4,
  lateNight: 0.3,
  strained: 0.3,
  sun: 0.15,
  mon: -0.1,
  tue: 0,
  wed: 0,
  thu: 0,
  fri: 0.05,
  sat: 0.15,
};
export const SLIP_PRIOR_BIAS = 0.8;
/** Where training starts and pulls toward: the shared weights where they exist (ADR 0036), else research. */
const PRIOR = FEATURES.map((f) => SHARED?.slip?.[f] ?? SLIP_PRIOR[f]);
const PRIOR_BIAS = SHARED?.slip ? (SHARED.slipBias ?? SLIP_PRIOR_BIAS) : SLIP_PRIOR_BIAS;

export interface SlipInput {
  habits: readonly Habit[];
  logs: Map<string, HabitLog>;
  dayLogs: readonly DayLog[];
  /** Days that don't count, such as a gentle season. */
  paused?: ReadonlySet<DayKey>;
  /** Sleep need in minutes. */
  sleepNeed: number;
  /** Watch and phone signals, when read. */
  signals?: readonly DaySignals[];
  today: DayKey;
}

export interface SlipRisk {
  habitId: string;
  /** Chance of a miss today, 0 to 1. */
  risk: number;
  /** What pushed the risk up most, strongest first, at most two. */
  reasons: Reason[];
  /** The weekday, for the weekday reason. */
  weekday: number;
}

export interface SlipModel {
  weights: number[];
  bias: number;
  /** How well it ranked the held-back days (NaN for the research model alone, which has none). */
  auc: number;
  samples: number;
  /** Learned from your history (starting from research), or the research model alone. */
  source: 'learned' | 'research';
}

const WEEKDAY_FEATURES: Feature[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/** Habits the model works with: fixed days, and not break-a-habit ones, which are logged as slips. */
function eligible(habits: readonly Habit[]): Habit[] {
  return habits.filter((h) => !h.archived && h.kind !== 'avoid' && hasFixedDays(h.schedule));
}

function counts(day: DayKey, input: SlipInput, habit: Habit, log: HabitLog): boolean {
  return day >= habit.startDay && isPlannedOn(habit.schedule, day) && !log.rests.has(day) && !(input.paused?.has(day) ?? false);
}

/** The features for one habit on one day, from what was known that morning. */
export function featuresFor(habit: Habit, log: HabitLog, day: DayKey, input: SlipInput, sleepByDay: Map<DayKey, DayLog>): number[] | null {
  const planned: DayKey[] = [];
  for (let i = 1; i <= 28; i++) {
    const d = addDays(day, -i);
    if (counts(d, input, habit, log)) planned.push(d);
  }
  if (planned.length < 3) return null;
  const done = planned.map((d) => isDoneOn(habit, log, d));
  const last7 = planned.filter((d) => daysBetween(d, day) <= 7);
  const rate7 = last7.length ? last7.filter((d) => isDoneOn(habit, log, d)).length / last7.length : 0.5;
  const rate28 = done.filter(Boolean).length / done.length;
  let gap = 28;
  for (let i = 1; i <= 28; i++) {
    if (isDoneOn(habit, log, addDays(day, -i))) {
      gap = i;
      break;
    }
  }
  const doneDays = planned.filter((d) => isDoneOn(habit, log, d));
  const tinyShare = doneDays.length ? doneDays.filter((d) => log.totals.get(d)?.tiny).length / doneDays.length : 0;
  const yesterday = addDays(day, -1);
  const missedYesterday = counts(yesterday, input, habit, log) && !isDoneOn(habit, log, yesterday) ? 1 : 0;
  // Last night's sleep is logged on the day itself; energy from the day before, since today's may come later.
  const night = sleepByDay.get(day);
  const shortSleep = night && night.sleep > 0 && night.sleep < input.sleepNeed - 60 ? 1 : 0;
  const before = sleepByDay.get(yesterday);
  const lowEnergy = before && before.energy > 0 && before.energy <= 2 ? 1 : 0;
  const body = bodyState(input.signals ?? [], day);
  const w = weekday(day);
  return [
    Math.log1p(gap - 1),
    missedYesterday,
    rate7,
    rate28,
    tinyShare,
    shortSleep,
    lowEnergy,
    body.late !== null && body.late >= LATE_MINUTES ? 1 : 0,
    strained(body) ? 1 : 0,
    ...WEEKDAY_FEATURES.map((_, i) => (i === w ? 1 : 0)),
  ];
}

interface Sample {
  x: number[];
  /** 1 for a miss. */
  y: number;
  day: DayKey;
}

function samplesFor(input: SlipInput): Sample[] {
  const sleepByDay = new Map(input.dayLogs.map((l) => [l.day, l]));
  const out: Sample[] = [];
  for (const habit of eligible(input.habits)) {
    const log = logFor(input.logs, habit.id);
    for (let i = 1; i <= TRAIN_DAYS; i++) {
      const day = addDays(input.today, -i);
      if (!counts(day, input, habit, log)) continue;
      const x = featuresFor(habit, log, day, input, sleepByDay);
      if (x) out.push({ x, y: isDoneOn(habit, log, day) ? 0 : 1, day });
    }
  }
  return out;
}

/**
 * The most likely model given the research weights and your history: logistic regression with a Gaussian prior
 * centred on the research weights (precision PRIOR_PRECISION per weight, the bias left free), found by Newton's method,
 * which settles in a handful of steps. Where your history says little, a weight stays near research; where it says
 * a lot, your history wins.
 */
function fit(samples: Sample[]): { weights: number[]; bias: number } {
  const n = FEATURES.length;
  const k = n + 1;
  let theta = [...PRIOR, PRIOR_BIAS];
  for (let iter = 0; iter < 25; iter++) {
    const h = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const g = new Array<number>(k).fill(0);
    for (const s of samples) {
      const x = [...s.x, 1];
      let z = 0;
      for (let j = 0; j < k; j++) z += theta[j]! * x[j]!;
      const p = sigmoid(z);
      const v = p * (1 - p);
      for (let i = 0; i < k; i++) {
        g[i]! += (p - s.y) * x[i]!;
        if (x[i] === 0) continue;
        for (let j = 0; j < k; j++) h[i]![j]! += v * x[i]! * x[j]!;
      }
    }
    for (let j = 0; j < n; j++) {
      g[j]! += PRIOR_PRECISION * (theta[j]! - PRIOR[j]!);
      h[j]![j]! += PRIOR_PRECISION;
    }
    // A whisper of pull on the bias keeps the step defined when every day was kept.
    h[n]![n]! += 1e-3;
    const step = solve(h, g);
    theta = theta.map((t, j) => t - step[j]!);
    if (step.every((d) => Math.abs(d) < 1e-6)) break;
  }
  return { weights: theta.slice(0, n), bias: theta[n]! };
}

function score(model: { weights: number[]; bias: number }, x: number[]): number {
  let z = model.bias;
  for (let j = 0; j < x.length; j++) z += model.weights[j]! * x[j]!;
  return sigmoid(z);
}

/** Area under the ROC curve: the chance a miss is scored above a done day. */
export function auc(scores: number[], labels: number[]): number {
  let pos = 0;
  let neg = 0;
  let wins = 0;
  for (let i = 0; i < scores.length; i++) {
    if (labels[i] === 1) pos += 1;
    else neg += 1;
  }
  for (let i = 0; i < scores.length; i++) {
    if (labels[i] !== 1) continue;
    for (let j = 0; j < scores.length; j++) {
      if (labels[j] !== 0) continue;
      if (scores[i]! > scores[j]!) wins += 1;
      else if (scores[i] === scores[j]) wins += 0.5;
    }
  }
  return pos && neg ? wins / (pos * neg) : 0.5;
}

/** The starting model alone (the shared weights where shipped, else research), before your history can be checked. */
export function researchModel(): SlipModel {
  return { weights: [...PRIOR], bias: PRIOR_BIAS, auc: Number.NaN, samples: 0, source: 'research' };
}

/** Trains on the history and checks itself on the last two weeks; null until there is enough to trust. */
export function trainSlipModel(input: SlipInput): SlipModel | null {
  return trainFrom(samplesFor(input), input);
}

/**
 * The model to use today: the learned one once there is enough history to check it (it may still stay quiet if it
 * ranks poorly), else the research model once a habit has about a week of history, else none.
 */
export function slipModelFor(input: SlipInput): SlipModel | null {
  const samples = samplesFor(input);
  const learned = trainFrom(samples, input);
  if (learned || !samples.length) return learned;
  const first = samples.reduce((a, s) => (s.day < a ? s.day : a), input.today);
  return daysBetween(first, input.today) >= COLD_START_DAYS ? researchModel() : null;
}

function trainFrom(samples: Sample[], input: SlipInput): SlipModel | null {
  if (samples.length < MIN_SAMPLES) return null;
  const first = samples.reduce((a, s) => (s.day < a ? s.day : a), input.today);
  if (daysBetween(first, input.today) < MIN_HISTORY_DAYS) return null;
  const cut = addDays(input.today, -CHECK_DAYS);
  const train = samples.filter((s) => s.day <= cut);
  const check = samples.filter((s) => s.day > cut);
  if (train.length < MIN_SAMPLES / 2 || check.length < 10) return null;
  if (!train.some((s) => s.y === 1) || !check.some((s) => s.y === 1) || !check.some((s) => s.y === 0)) return null;
  const tried = fit(train);
  const quality = auc(
    check.map((s) => score(tried, s.x)),
    check.map((s) => s.y),
  );
  // The final model learns from everything, now that it has shown it can rank.
  return { ...fit(samples), auc: quality, samples: samples.length, source: 'learned' };
}

/** Today's risk for each habit planned today and not yet done, highest first, once the model has proved itself. */
export function slipRisks(input: SlipInput, model: SlipModel | null = slipModelFor(input)): SlipRisk[] {
  if (!model || (model.source === 'learned' && !(model.auc >= MIN_AUC))) return [];
  const sleepByDay = new Map(input.dayLogs.map((l) => [l.day, l]));
  const out: SlipRisk[] = [];
  const w = weekday(input.today);
  for (const habit of eligible(input.habits)) {
    const log = logFor(input.logs, habit.id);
    if (!counts(input.today, input, habit, log) || isDoneOn(habit, log, input.today)) continue;
    const x = featuresFor(habit, log, input.today, input, sleepByDay);
    if (!x) continue;
    const risk = score(model, x);
    // Each reason's push: its weight times how far today's value is from a calm day.
    const push: [Reason, number][] = [
      ['gap', model.weights[0]! * x[0]!],
      ['missedYesterday', model.weights[1]! * x[1]!],
      ['rate7', model.weights[2]! * (x[2]! - 1)],
      ['shortSleep', model.weights[5]! * x[5]!],
      ['lowEnergy', model.weights[6]! * x[6]!],
      ['lateNight', model.weights[7]! * x[7]!],
      ['strained', model.weights[8]! * x[8]!],
      ['weekday', model.weights[9 + w]!],
    ];
    const reasons = push
      .filter(([, p]) => p > 0.15)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([r]) => r);
    out.push({ habitId: habit.id, risk, reasons, weekday: w });
  }
  return out.sort((a, b) => b.risk - a.risk);
}

/** The one habit worth a word today, if any, and whether it came from the research model alone. */
export function atRiskToday(input: SlipInput, model: SlipModel | null = slipModelFor(input)): (SlipRisk & { research: boolean }) | null {
  const top = slipRisks(input, model)[0];
  const research = model?.source === 'research';
  return top && top.risk >= (research ? PRIOR_RISK_AT : RISK_AT) ? { ...top, research } : null;
}
