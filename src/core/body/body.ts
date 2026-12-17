/**
 * Body and rest: a weekly mix of endurance, strength and mobility (the WHO
 * guidance, Outlive, Spark), short guided breathing (Breath), planned rest
 * days that keep streaks and the pet safe (Rest, Burnout), and a weekly check
 * on whether the load jumped. Food is ticked off as habits; nothing here
 * counts calories.
 */
import { addDays, daysBetween, isDayKey, type DayKey } from '../dates';

export const MOVE_KINDS = ['endurance', 'strength', 'mobility', 'breath', 'quiet'] as const;
/** Kinds that calm rather than move: no exercise, no strain. */
const CALM_KINDS: ReadonlySet<MoveKind> = new Set<MoveKind>(['breath', 'quiet']);
export type MoveKind = (typeof MOVE_KINDS)[number];

export const MAX_MOVE_MINUTES = 600;
/** WHO: at least 150 minutes of moderate activity a week, strength on 2 days. */
export const DEFAULT_TARGETS = { endurance: 150, strength: 2, mobility: 2 } as const;
export const TARGET_LIMITS = {
  endurance: { min: 30, max: 600 },
  strength: { min: 1, max: 7 },
  mobility: { min: 1, max: 7 },
} as const;
/** VO2 max, how much oxygen the body can use, in ml/kg/min: the range a goal can have and where one starts. */
export const VO2 = { min: 15, max: 85, start: 40 } as const;

/** A goal or a reading typed in, or 0 for none. */
export function cleanVo2(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(VO2.max, Math.max(VO2.min, Math.round(value)));
}

export type Targets = { endurance: number; strength: number; mobility: number };

/** A device writes the minutes Health saw in a day under this id, so a later read replaces it. */
export const HEALTH_MOVE_PREFIX = 'health|';
/** A week counts as a jump when it is this many times the usual week. */
export const STRAIN_RATIO = 1.5;
/** Below this many usual minutes a week, any start looks like a jump, so none is reported. */
export const STRAIN_MIN_USUAL = 60;
export const TIRED_SLEEP_MINUTES = 360;

export interface Move {
  id: string;
  day: DayKey;
  kind: MoveKind;
  minutes: number;
  at: number;
}

export function isMoveKind(value: unknown): value is MoveKind {
  return (MOVE_KINDS as readonly unknown[]).includes(value);
}

export function cleanMoveMinutes(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_MOVE_MINUTES, Math.max(0, Math.round(value)));
}

export function normaliseMove(id: unknown, row: Record<string, unknown>): Move | null {
  if (typeof id !== 'string' || !id || !isDayKey(row.day) || !isMoveKind(row.kind)) return null;
  const minutes = cleanMoveMinutes(typeof row.minutes === 'number' ? row.minutes : 0);
  if (minutes <= 0) return null;
  const at = typeof row.at === 'number' && Number.isFinite(row.at) ? Math.max(0, row.at) : 0;
  return { id, day: row.day, kind: row.kind, minutes, at };
}

export function cleanTarget(kind: keyof Targets, value: unknown): number {
  const limits = TARGET_LIMITS[kind];
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TARGETS[kind];
  return Math.min(limits.max, Math.max(limits.min, Math.round(value)));
}

export interface WeekMix {
  /** Endurance minutes in the last seven days. */
  endurance: number;
  /** Days with any strength work. */
  strength: number;
  /** Days with any mobility work. */
  mobility: number;
  breath: number;
}

/** The last seven days, today included. */
export function weekMix(moves: Move[], today: DayKey): WeekMix {
  const from = addDays(today, -6);
  const mix: WeekMix = { endurance: 0, strength: 0, mobility: 0, breath: 0 };
  const strengthDays = new Set<DayKey>();
  const mobilityDays = new Set<DayKey>();
  for (const m of moves) {
    if (m.day < from || m.day > today) continue;
    if (m.kind === 'endurance') mix.endurance += m.minutes;
    else if (m.kind === 'breath') mix.breath += m.minutes;
    else if (CALM_KINDS.has(m.kind)) continue;
    else if (m.kind === 'strength') strengthDays.add(m.day);
    else mobilityDays.add(m.day);
  }
  mix.strength = strengthDays.size;
  mix.mobility = mobilityDays.size;
  return mix;
}

export type StrainLevel = 'quiet' | 'steady' | 'jump';

export interface Strain {
  /** Movement minutes in the last seven days, breathing left out. */
  week: number;
  /** The average week over the 28 days before. */
  usual: number;
  level: StrainLevel;
  /** Average sleep in the last seven days was short, from the check-in. */
  tired: boolean;
}

/**
 * Whether this week's load jumped against the usual week. A sudden jump,
 * more than a slow build, is when rest matters most.
 */
export function strainCheck(moves: Move[], today: DayKey, sleepAverage: number | null): Strain {
  const weekFrom = addDays(today, -6);
  const usualFrom = addDays(today, -34);
  let week = 0;
  let before = 0;
  for (const m of moves) {
    if (CALM_KINDS.has(m.kind) || m.day > today) continue;
    if (m.day >= weekFrom) week += m.minutes;
    else if (m.day >= usualFrom) before += m.minutes;
  }
  const usual = Math.round(before / 4);
  const level: StrainLevel = week === 0 ? 'quiet' : usual >= STRAIN_MIN_USUAL && week >= usual * STRAIN_RATIO ? 'jump' : 'steady';
  return { week, usual, level, tired: sleepAverage !== null && sleepAverage > 0 && sleepAverage < TIRED_SLEEP_MINUTES };
}

/** Days since the last planned rest day, or null if there has been none in the last 30. */
export function daysSinceRest(restDays: Iterable<DayKey>, today: DayKey): number | null {
  let last: DayKey | null = null;
  for (const d of restDays) if (d <= today && d >= addDays(today, -30) && (last === null || d > last)) last = d;
  return last === null ? null : daysBetween(last, today);
}

export type BreathPhase = 'in' | 'topUp' | 'hold' | 'out' | 'rest';

/**
 * Breathing patterns, as phases and seconds. Each is slow, with the breath
 * out at least as long as the breath in.
 */
export const BREATH_PATTERNS = {
  /**
   * Cyclic sighing: a breath in through the nose, a short second breath in to
   * fill the lungs, then a long breath out through the mouth. In a month-long
   * trial five minutes a day lifted mood and lowered breathing rate more than
   * mindfulness meditation did (Balban et al., Cell Reports Medicine, 2023).
   */
  sigh: [
    ['in', 2],
    ['topUp', 1],
    ['out', 6],
  ],
  /** Slow breathing with a longer breath out: in 4, out 6. */
  slow: [
    ['in', 4],
    ['out', 6],
  ],
  /** Even breathing at about five and a half breaths a minute, the pace used in heart-rate-variability training. */
  even: [
    ['in', 5.5],
    ['out', 5.5],
  ],
  /** Even box breathing: in 4, hold 4, out 4, hold 4. */
  box: [
    ['in', 4],
    ['hold', 4],
    ['out', 4],
    ['rest', 4],
  ],
  /** 4-7-8, a slow pattern often used to wind down before sleep: in 4, hold 7, out 8. */
  relax: [
    ['in', 4],
    ['hold', 7],
    ['out', 8],
  ],
} as const satisfies Record<string, readonly (readonly [BreathPhase, number])[]>;

export const BREATH_PATTERN_KEYS = Object.keys(BREATH_PATTERNS) as BreathPattern[];

export function isBreathPattern(value: unknown): value is BreathPattern {
  return typeof value === 'string' && Object.hasOwn(BREATH_PATTERNS, value);
}

export type BreathPattern = keyof typeof BREATH_PATTERNS;

export interface BreathStep {
  phase: BreathPhase;
  /** Whole seconds left in this phase, counting down to 1. */
  secondsLeft: number;
  /** How far through this phase, 0 to 1. */
  progress: number;
  /** Breaths finished. */
  cycles: number;
}

export function cycleSeconds(pattern: BreathPattern): number {
  return BREATH_PATTERNS[pattern].reduce((s, [, n]) => s + n, 0);
}

/** Where a breathing session is after `elapsedMs`. */
export function breathStep(pattern: BreathPattern, elapsedMs: number): BreathStep {
  const steps = BREATH_PATTERNS[pattern];
  const cycle = cycleSeconds(pattern) * 1000;
  const t = Math.max(0, elapsedMs);
  const cycles = Math.floor(t / cycle);
  let within = t - cycles * cycle;
  for (const [phase, seconds] of steps) {
    const ms = seconds * 1000;
    if (within < ms) return { phase, secondsLeft: Math.ceil((ms - within) / 1000), progress: within / ms, cycles };
    within -= ms;
  }
  const [phase] = steps[0] as readonly [BreathPhase, number];
  return { phase, secondsLeft: steps[0]?.[1] ?? 0, progress: 0, cycles: cycles + 1 };
}

/** Food habits to tick off. Names come from the app's strings. */
export const FOOD_HABITS = [
  { key: 'veg', emoji: '🥦', kind: 'check', target: 1 },
  { key: 'water', emoji: '💧', kind: 'count', target: 8 },
  { key: 'slow', emoji: '🍽️', kind: 'check', target: 1 },
  { key: 'late', emoji: '🌙', kind: 'check', target: 1 },
  { key: 'fruit', emoji: '🍎', kind: 'check', target: 1 },
] as const;

/**
 * Days the pet counts toward its traits: days with movement feed "mover",
 * days with breathing or quiet time feed "calm".
 */
export function bodyTraitDays(moves: Move[], upTo: DayKey): Map<'mover' | 'calm', number> {
  const mover = new Set<DayKey>();
  const calm = new Set<DayKey>();
  for (const m of moves) {
    if (m.day > upTo) continue;
    (CALM_KINDS.has(m.kind) ? calm : mover).add(m.day);
  }
  const out = new Map<'mover' | 'calm', number>();
  if (mover.size) out.set('mover', mover.size);
  if (calm.size) out.set('calm', calm.size);
  return out;
}
