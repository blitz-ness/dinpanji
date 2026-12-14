/**
 * The burnout forecast. It runs on the device, from daily totals only.
 *
 * 1. **Personal baselines.** Each input is turned into a robust z-score
 *    against the person's own previous 28 days (median and MAD), so a busy
 *    week means busy for them. An input with fewer than 7 earlier days, or
 *    missing that day, counts as unknown, never as zero.
 * 2. **A hidden strain level.** Work load and work outside hours push strain
 *    up; sleep, movement, mood and energy pull it down (the effort-recovery
 *    model, Meijman & Mulder 1998). Strain carries over from day to day and
 *    fades with a half-life of about four days. A one-dimensional Kalman
 *    filter keeps the level and how sure it is, and corrects it with the
 *    daily "how drained?" tap and the weekly check.
 * 3. **The person's own scale.** The weekly check (Copenhagen Burnout
 *    Inventory, 0 to 100) is linked to strain by score = a + b × strain,
 *    with a and b learnt by Bayesian linear regression from the person's
 *    checks, starting from priors.
 * 4. **A two-week forecast** rolls strain forward with the meetings already
 *    booked and everything else at the person's usual, and gives the chance
 *    the check would reach 50 (high burnout in the PUMA study).
 * 5. **Reasons** are each input's share of what pushed strain up over the
 *    last week. **What if** runs the forecast again with fewer meetings,
 *    evenings off or a day off.
 * 6. **An accuracy gate.** Nothing but a labelled early guess before 14 days
 *    of data and 2 checks. From 4 checks on, each check is predicted from the
 *    days before it; if that does worse than simply taking the person's
 *    average check, the forecast stays quiet.
 *
 * Research behind the weights and limits: Wendsche & Lohmann-Haislah 2017
 * (detachment and exhaustion, r = -0.36), Albulescu et al. 2022 (micro-
 * breaks), the WRSD Garmin study (wearables alone, AUC about 0.66) and
 * GLOBEM (cross-dataset AUC 0.52 to 0.58, which is why the person's own
 * checks matter more than any shared model).
 */
import { addDays, daysBetween, type DayKey } from '../dates';
import { cbiScore, HIGH_BURNOUT, type BurnoutCheck, type DrainedDay } from './cbi';
import { SHARED_BALANCE } from './sharedWeights';
import type { WorkDay } from './work';

export const FEATURES = [
  'meetings',
  'workApps',
  'span',
  'chain',
  'after',
  'late',
  'sleep',
  'restingHr',
  'hrv',
  'move',
  'stretch',
  'mood',
  'energy',
] as const;
export type Feature = (typeof FEATURES)[number];

export type FeatureGroup = 'load' | 'outside' | 'recovery' | 'support';
export const FEATURE_GROUP: Record<Feature, FeatureGroup> = {
  meetings: 'load',
  workApps: 'load',
  span: 'load',
  chain: 'load',
  after: 'outside',
  late: 'outside',
  sleep: 'recovery',
  restingHr: 'recovery',
  hrv: 'recovery',
  move: 'recovery',
  stretch: 'recovery',
  mood: 'support',
  energy: 'support',
};

/**
 * Starting weights: how much one standard step above the person's usual moves
 * strain. Positive adds strain. Shared weights trained on public data replace
 * these when present.
 */
export type Weights = Record<Feature, number>;
export const PRIOR_WEIGHTS: Weights = {
  meetings: 0.3,
  workApps: 0.2,
  span: 0.3,
  chain: 0.15,
  after: 0.4,
  late: 0.2,
  sleep: -0.35,
  restingHr: 0.1,
  hrv: -0.1,
  move: -0.15,
  stretch: 0.15,
  mood: -0.25,
  energy: -0.25,
};

/** Largest weight a shared run may set; anything else is dropped as a broken run. */
export const MAX_SHARED_WEIGHT = 2;

/**
 * The research weights with any shared weights trained on public data laid
 * over them (ADR 0047). A value that isn't a known input or a sane number is
 * ignored, so a bad training run can't break the forecast.
 */
export function startingWeights(shared: { weights: Record<string, number> } | null = SHARED_BALANCE): Weights {
  const out = { ...PRIOR_WEIGHTS };
  if (!shared) return out;
  for (const [f, w] of Object.entries(shared.weights)) {
    if ((FEATURES as readonly string[]).includes(f) && typeof w === 'number' && Number.isFinite(w) && Math.abs(w) <= MAX_SHARED_WEIGHT) {
      out[f as Feature] = w;
    }
  }
  return out;
}

/** One day's raw inputs; null when the source had nothing that day. */
export type DayInputs = { day: DayKey } & Record<Feature, number | null>;

export const BASELINE_DAYS = 28;
export const MIN_BASELINE = 7;
export const Z_LIMIT = 3;
/** Strain kept from one day to the next: a half-life of about four days. */
export const CARRY = 0.84;
export const PUSH = 0.35;
export const PROCESS_VARIANCE = 0.05;
export const START_VARIANCE = 1;
/** The drained tap (0 to 4) read as strain, and how much it is trusted. */
export const DRAINED_CENTRE = 1.5;
export const DRAINED_STEP = 1.2;
export const DRAINED_VARIANCE = 0.6;
/** Priors for score = a + b × strain. Work burnout in PUMA averaged in the 30s and 40s. */
export const PRIOR_A = { mean: 40, sd: 15 };
export const PRIOR_B = { mean: 15, sd: 8 };
export const CHECK_NOISE_SD = 10;
export const FORECAST_DAYS = 14;
export const GATE_DAYS = 14;
export const GATE_CHECKS = 2;
export const EARLY_DAYS = 7;
export const VALIDATE_CHECKS = 4;

export type BalanceState = 'steady' | 'stretched' | 'strained' | 'atRisk';

export function balanceState(score: number): BalanceState {
  if (score >= 75) return 'atRisk';
  if (score >= HIGH_BURNOUT) return 'strained';
  if (score >= 35) return 'stretched';
  return 'steady';
}

// ---------------------------------------------------------------------------
// Inputs

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface Baseline {
  median: number;
  scale: number;
}

/** Median and scaled MAD of the values, or null with too few. A flat history still gets a small scale. */
export function baselineOf(values: readonly number[]): Baseline | null {
  if (values.length < MIN_BASELINE) return null;
  const m = median(values);
  const mad = median(values.map((v) => Math.abs(v - m))) * 1.4826;
  const floor = Math.max(Math.abs(m) * 0.1, 1);
  return { median: m, scale: Math.max(mad, floor) };
}

export function zScore(value: number, base: Baseline): number {
  return Math.max(-Z_LIMIT, Math.min(Z_LIMIT, (value - base.median) / base.scale));
}

/** Each input's baseline from the days before `day`. */
export function baselinesBefore(days: readonly DayInputs[], day: DayKey): Partial<Record<Feature, Baseline>> {
  const from = addDays(day, -BASELINE_DAYS);
  const window = days.filter((d) => d.day >= from && d.day < day);
  const out: Partial<Record<Feature, Baseline>> = {};
  for (const f of FEATURES) {
    const values = window.flatMap((d) => (d[f] === null ? [] : [d[f]]));
    const base = baselineOf(values);
    if (base) out[f] = base;
  }
  return out;
}

export type Contributions = Partial<Record<Feature, number>>;

/** What each known input adds to strain that day. */
export function contributions(input: DayInputs, base: Partial<Record<Feature, Baseline>>, weights: Weights): Contributions {
  const out: Contributions = {};
  for (const f of FEATURES) {
    const value = input[f];
    const b = base[f];
    if (value === null || !b) continue;
    out[f] = weights[f] * zScore(value, b);
  }
  return out;
}

function sum(c: Contributions): number {
  return Object.values(c).reduce((s, v) => s + (v ?? 0), 0);
}

// ---------------------------------------------------------------------------
// The filter

export interface StrainDay {
  day: DayKey;
  /** Strain after the day's inputs and corrections, with its variance. */
  mean: number;
  variance: number;
  push: Contributions;
  known: number;
}

export interface Calibration {
  a: number;
  b: number;
}

export const PRIOR_CALIBRATION: Calibration = { a: PRIOR_A.mean, b: PRIOR_B.mean };

interface FilterOptions {
  weights: Weights;
  calibration: Calibration;
  /** Checks to correct with; leave out a check to test against it. */
  checks: readonly { day: DayKey; score: number }[];
  drained: readonly DrainedDay[];
}

function correct(mean: number, variance: number, observed: number, noise: number): [number, number] {
  const gain = variance / (variance + noise);
  return [mean + gain * (observed - mean), (1 - gain) * variance];
}

/** Runs the filter over every day in order, from the first day with inputs. */
export function strainSeries(days: readonly DayInputs[], options: FilterOptions): StrainDay[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => (a.day < b.day ? -1 : 1));
  const byDay = new Map(sorted.map((d) => [d.day, d]));
  const drained = new Map(options.drained.map((d) => [d.day, d.level]));
  const checks = new Map(options.checks.map((c) => [c.day, c.score]));
  const { a, b } = options.calibration;
  const checkVariance = (CHECK_NOISE_SD / Math.max(b, 1)) ** 2;

  const out: StrainDay[] = [];
  let mean = 0;
  let variance = START_VARIANCE;
  const last = sorted[sorted.length - 1]!.day;
  for (let day = sorted[0]!.day; day <= last; day = addDays(day, 1)) {
    const input = byDay.get(day);
    const push = input ? contributions(input, baselinesBefore(sorted, day), options.weights) : {};
    mean = CARRY * mean + PUSH * sum(push);
    variance = CARRY * CARRY * variance + PROCESS_VARIANCE;
    const tap = drained.get(day);
    if (tap !== undefined) [mean, variance] = correct(mean, variance, (tap - DRAINED_CENTRE) / DRAINED_STEP, DRAINED_VARIANCE);
    const score = checks.get(day);
    if (score !== undefined) [mean, variance] = correct(mean, variance, (score - a) / Math.max(b, 1), checkVariance);
    out.push({ day, mean, variance, push, known: Object.keys(push).length });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The person's own scale

/**
 * Bayesian linear regression of check scores on the strain the filter had
 * just before each check, with the priors above.
 */
export function calibrate(pairs: readonly { strain: number; score: number }[]): Calibration {
  const noise = CHECK_NOISE_SD ** 2;
  // Precision matrix and vector, starting from the priors.
  let paa = 1 / PRIOR_A.sd ** 2;
  let pab = 0;
  let pbb = 1 / PRIOR_B.sd ** 2;
  let va = PRIOR_A.mean / PRIOR_A.sd ** 2;
  let vb = PRIOR_B.mean / PRIOR_B.sd ** 2;
  for (const { strain, score } of pairs) {
    paa += 1 / noise;
    pab += strain / noise;
    pbb += (strain * strain) / noise;
    va += score / noise;
    vb += (strain * score) / noise;
  }
  const det = paa * pbb - pab * pab;
  const a = (pbb * va - pab * vb) / det;
  const b = (paa * vb - pab * va) / det;
  // Strain only ever means more burnout, never less.
  return { a, b: Math.max(b, 1) };
}

// ---------------------------------------------------------------------------
// Forecast, reasons and what-if

export interface ForecastPoint {
  day: DayKey;
  score: number;
  /** Chance the weekly check would be 50 or more. */
  high: number;
}

function normalCdf(x: number): number {
  // Abramowitz and Stegun 7.1.26.
  const t = 1 / (1 + 0.3275911 * Math.abs(x / Math.SQRT2));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-((x / Math.SQRT2) ** 2));
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

export function pointFor(day: DayKey, mean: number, variance: number, calibration: Calibration): ForecastPoint {
  const score = Math.max(0, Math.min(100, calibration.a + calibration.b * mean));
  const sd = Math.sqrt(calibration.b ** 2 * variance + CHECK_NOISE_SD ** 2);
  return { day, score, high: 1 - normalCdf((HIGH_BURNOUT - (calibration.a + calibration.b * mean)) / sd) };
}

export type WhatIf = 'none' | 'fewerMeetings' | 'eveningsOff' | 'dayOff';
export const WHAT_IFS: WhatIf[] = ['fewerMeetings', 'eveningsOff', 'dayOff'];

/** The days ahead as known now: booked meetings from the calendar, the rest left at the person's usual. */
export function daysAhead(ahead: readonly WorkDay[], today: DayKey, whatIf: WhatIf, workDays: readonly number[]): DayInputs[] {
  const byDay = new Map(ahead.map((d) => [d.day, d]));
  let dayOffUsed = false;
  const out: DayInputs[] = [];
  for (let i = 1; i <= FORECAST_DAYS; i++) {
    const day = addDays(today, i);
    const w = byDay.get(day);
    const input: DayInputs = { day, ...EMPTY_INPUTS };
    if (w?.hasCalendar) {
      input.meetings = w.meetings;
      input.chain = w.chain;
    }
    if (whatIf === 'fewerMeetings' && input.meetings !== null) {
      input.meetings *= 0.7;
      input.chain = (input.chain ?? 0) * 0.5;
    }
    if (whatIf === 'eveningsOff') input.after = 0;
    if (whatIf === 'dayOff' && !dayOffUsed && workDays.includes(new Date(`${day}T12:00:00Z`).getUTCDay())) {
      dayOffUsed = true;
      input.meetings = 0;
      input.chain = 0;
      input.workApps = 0;
      input.span = 0;
      input.after = 0;
    }
    out.push(input);
  }
  return out;
}

export const EMPTY_INPUTS: Record<Feature, number | null> = Object.fromEntries(FEATURES.map((f) => [f, null])) as Record<
  Feature,
  number | null
>;

/** Rolls strain forward over the days ahead, scoring day 7 and day 14. */
export function forecast(
  history: readonly DayInputs[],
  last: StrainDay,
  ahead: readonly DayInputs[],
  weights: Weights,
  calibration: Calibration,
): ForecastPoint[] {
  const base = baselinesBefore(history, addDays(last.day, 1));
  let mean = last.mean;
  let variance = last.variance;
  const points: ForecastPoint[] = [];
  ahead.forEach((input, i) => {
    mean = CARRY * mean + PUSH * sum(contributions(input, base, weights));
    variance = CARRY * CARRY * variance + PROCESS_VARIANCE;
    if (i === 6 || i === ahead.length - 1) points.push(pointFor(input.day, mean, variance, calibration));
  });
  return points;
}

export interface Reason {
  feature: Feature;
  /** Share of what pushed strain up over the last week, 0 to 1. */
  share: number;
}

/** The inputs that pushed strain up most over the last seven days, largest first. */
export function reasons(series: readonly StrainDay[], today: DayKey, count = 3): Reason[] {
  const from = addDays(today, -6);
  const totals = new Map<Feature, number>();
  for (const s of series) {
    if (s.day < from || s.day > today) continue;
    for (const [f, v] of Object.entries(s.push) as [Feature, number][]) if (v > 0) totals.set(f, (totals.get(f) ?? 0) + v);
  }
  const all = [...totals.values()].reduce((s, v) => s + v, 0);
  if (all <= 0) return [];
  return [...totals.entries()]
    .map(([feature, v]) => ({ feature, share: v / all }))
    .sort((x, y) => y.share - x.share)
    .slice(0, count);
}

// ---------------------------------------------------------------------------
// Putting it together

export type Readiness = 'none' | 'early' | 'ready' | 'quiet';

export interface Validation {
  /** Mean absolute error of the model and of the person's running average, on held-out checks. */
  model: number;
  average: number;
  tested: number;
}

export interface BalanceForecast {
  readiness: Readiness;
  /** Days with any input so far. */
  days: number;
  checks: number;
  /** Today's strain read as a check score, and its state. */
  now: ForecastPoint | null;
  state: BalanceState | null;
  ahead: ForecastPoint[];
  reasons: Reason[];
  /** Inputs that were never known in the last 28 days. */
  missing: Feature[];
  calibration: Calibration;
  validation: Validation | null;
}

export interface ForecastInput {
  days: readonly DayInputs[];
  /** Calendar days ahead of today. */
  ahead: readonly WorkDay[];
  checks: readonly BurnoutCheck[];
  drained: readonly DrainedDay[];
  today: DayKey;
  workDays: readonly number[];
  weights?: Weights;
  whatIf?: WhatIf;
}

function scored(checks: readonly BurnoutCheck[], today: DayKey): { day: DayKey; score: number }[] {
  return checks
    .flatMap((c) => {
      const score = cbiScore(c.answers);
      return score === null || c.day > today ? [] : [{ day: c.day, score }];
    })
    .sort((a, b) => (a.day < b.day ? -1 : 1));
}

function hasAny(d: DayInputs): boolean {
  return FEATURES.some((f) => d[f] !== null);
}

/** Strain the day before each check, from a run that hasn't seen that check. */
function pairsFor(days: readonly DayInputs[], checks: readonly { day: DayKey; score: number }[], options: Omit<FilterOptions, 'checks'>) {
  const series = strainSeries(days, { ...options, checks: [] });
  const byDay = new Map(series.map((s) => [s.day, s]));
  return checks.flatMap((c) => {
    const s = byDay.get(addDays(c.day, -1)) ?? byDay.get(c.day);
    return s ? [{ strain: s.mean, score: c.score, day: c.day }] : [];
  });
}

/**
 * Tests the model on each check from the third on, using only what came
 * before it, against the plain average of the checks before.
 */
export function validate(
  days: readonly DayInputs[],
  checks: readonly { day: DayKey; score: number }[],
  drained: readonly DrainedDay[],
  weights: Weights,
): Validation | null {
  if (checks.length < VALIDATE_CHECKS) return null;
  let model = 0;
  let average = 0;
  let tested = 0;
  for (let k = 2; k < checks.length; k++) {
    const target = checks[k]!;
    const before = checks.slice(0, k);
    const history = days.filter((d) => d.day < target.day);
    const taps = drained.filter((d) => d.day < target.day);
    if (history.length === 0) continue;
    const calibration = calibrate(pairsFor(history, before, { weights, calibration: PRIOR_CALIBRATION, drained: taps }));
    const series = strainSeries(history, { weights, calibration, checks: before, drained: taps });
    const last = series[series.length - 1]!;
    const steps = Math.max(0, daysBetween(last.day, target.day));
    const mean = last.mean * CARRY ** steps;
    const predicted = Math.max(0, Math.min(100, calibration.a + calibration.b * mean));
    model += Math.abs(predicted - target.score);
    average += Math.abs(before.reduce((s, c) => s + c.score, 0) / before.length - target.score);
    tested += 1;
  }
  return tested === 0 ? null : { model: model / tested, average: average / tested, tested };
}

export function balanceForecast(input: ForecastInput): BalanceForecast {
  const weights = input.weights ?? startingWeights();
  const days = input.days.filter((d) => d.day <= input.today && hasAny(d)).sort((a, b) => (a.day < b.day ? -1 : 1));
  const checks = scored(input.checks, input.today);
  const drained = input.drained.filter((d) => d.day <= input.today);
  const recent = days.filter((d) => d.day > addDays(input.today, -BASELINE_DAYS));
  const missing = FEATURES.filter((f) => recent.every((d) => d[f] === null));
  const empty: BalanceForecast = {
    readiness: 'none',
    days: days.length,
    checks: checks.length,
    now: null,
    state: null,
    ahead: [],
    reasons: [],
    missing,
    calibration: PRIOR_CALIBRATION,
    validation: null,
  };
  if (days.length < EARLY_DAYS) return empty;

  const calibration = calibrate(pairsFor(days, checks, { weights, calibration: PRIOR_CALIBRATION, drained }));
  // Run up to today even when today has no inputs yet, so strain fades on quiet days.
  const withToday = days[days.length - 1]!.day === input.today ? days : [...days, { day: input.today, ...EMPTY_INPUTS }];
  const series = strainSeries(withToday, { weights, calibration, checks, drained });
  const last = series[series.length - 1]!;
  const now = pointFor(input.today, last.mean, last.variance, calibration);
  const ahead = forecast(days, last, daysAhead(input.ahead, input.today, input.whatIf ?? 'none', input.workDays), weights, calibration);
  const validation = validate(days, checks, drained, weights);

  let readiness: Readiness = days.length >= GATE_DAYS && checks.length >= GATE_CHECKS ? 'ready' : 'early';
  if (validation && validation.model >= validation.average) readiness = 'quiet';

  return {
    ...empty,
    readiness,
    now,
    state: balanceState(now.score),
    ahead,
    reasons: reasons(series, input.today),
    calibration,
    validation,
  };
}

// ---------------------------------------------------------------------------
// From what the app stores

export interface InputSources {
  work: readonly WorkDay[];
  signals: readonly {
    day: DayKey;
    restingHr: number;
    hrv: number;
    late: number;
    computer?: number;
    computerStretch?: number;
  }[];
  dayLogs: readonly { day: DayKey; mood: number; energy: number; sleep: number }[];
  moves: readonly { day: DayKey; minutes: number }[];
  /** True when the person logs movement, so a day with none is a day without movement. */
  movesTracked: boolean;
  today: DayKey;
}

const positive = (n: number | undefined): number | null => (n !== undefined && n > 0 ? n : null);

/** Each day's inputs up to today, from work, signals, the daily log and movement. */
export function dayInputs(sources: InputSources): DayInputs[] {
  const out = new Map<DayKey, DayInputs>();
  const at = (day: DayKey): DayInputs => {
    let d = out.get(day);
    if (!d) out.set(day, (d = { day, ...EMPTY_INPUTS }));
    return d;
  };
  const from = addDays(sources.today, -(BASELINE_DAYS * 4));
  const inRange = (day: DayKey) => day >= from && day <= sources.today;

  for (const w of sources.work) {
    if (!inRange(w.day) || !(w.hasApps || w.hasCalendar)) continue;
    const d = at(w.day);
    if (w.hasCalendar) {
      d.meetings = w.meetings;
      d.chain = w.chain;
    }
    if (w.hasApps) d.workApps = w.work + 0.5 * w.mixed;
    d.span = w.span;
    d.after = (w.hasApps ? w.after + 0.5 * w.mixedAfter : 0) + (w.hasCalendar ? w.meetingsAfter : 0);
  }
  for (const s of sources.signals) {
    if (!inRange(s.day)) continue;
    const d = at(s.day);
    if (s.late >= 0) d.late = s.late;
    d.restingHr = positive(s.restingHr);
    d.hrv = positive(s.hrv);
    if (s.computer !== undefined && s.computer > 0) d.stretch = s.computerStretch ?? null;
  }
  for (const log of sources.dayLogs) {
    if (!inRange(log.day)) continue;
    const d = at(log.day);
    d.sleep = positive(log.sleep);
    d.mood = positive(log.mood);
    d.energy = positive(log.energy);
  }
  if (sources.movesTracked) {
    const minutes = new Map<DayKey, number>();
    for (const m of sources.moves) if (inRange(m.day)) minutes.set(m.day, (minutes.get(m.day) ?? 0) + m.minutes);
    for (const d of out.values()) d.move = minutes.get(d.day) ?? 0;
    for (const [day, total] of minutes) at(day).move = total;
  }
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}
