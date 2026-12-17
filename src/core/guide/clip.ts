/**
 * The intro clip: one shot of about sixteen seconds on the pet's planet. Rain wakes the seed, it
 * runs past three habits that grow into trees, the camera pulls back to the whole of life, a phone
 * closes around it, and it comes home. Everything is placed on one clock in milliseconds, so any
 * moment can also be shown as a still picture. `src/ui/guide/Intro.tsx` draws it.
 */
import type { PetStageId } from '../pet';
import type { PetAct } from '../pet/acts';

/** What is said, one short line at a time. */
export type Beat = 'hello' | 'habit' | 'grow' | 'areas' | 'yours' | 'ready';

export interface Moment {
  /** Null until the pet is awake: the first second needs no words. */
  beat: Beat | null;
  stage: PetStageId;
  asleep: boolean;
  /** How many of the three habits are done. */
  done: number;
  act: PetAct | null;
}

/** When something changes, and what. Whatever isn't named stays as it was; an act is played once. */
export const CUES: readonly ({ at: number } & Partial<Moment>)[] = [
  { at: 0, beat: null, stage: 'seed', asleep: true, done: 0 },
  { at: 1500, asleep: false, act: 'giggle' },
  { at: 2100, stage: 'hatchling', beat: 'hello', act: 'wave' },
  { at: 3900, beat: 'habit', act: 'jog' },
  { at: 5000, done: 1, act: 'cheer' },
  { at: 5300, stage: 'sprout' },
  { at: 6100, act: 'jog' },
  { at: 7100, done: 2, act: 'cheer' },
  { at: 7300, stage: 'young', beat: 'grow' },
  { at: 8100, act: 'jog' },
  { at: 9100, done: 3, act: 'bounce' },
  { at: 9300, stage: 'adult' },
  { at: 10500, beat: 'areas', act: 'look' },
  { at: 13000, beat: 'yours', act: 'hug' },
  { at: 15600, beat: 'ready', act: 'flip' },
];
export const CLIP_MS = 16_600;

/** The moments shown one by one when nothing may move, each in the middle of its line. */
export const STILLS = [3400, 5900, 9900, 12_700, 15_000, CLIP_MS] as const;

/** Everything as it is at `ms`. `n` counts the cues so far, so the same act can be played again. */
export function momentAt(ms: number): Moment & { n: number } {
  const past = CUES.filter((c) => c.at <= ms);
  const all = Object.assign({}, ...past) as Moment;
  return { ...all, act: past.at(-1)?.act ?? null, n: past.length };
}

/** From `from` to `until` the value goes to `to`. */
export type Move = readonly [from: number, until: number, to: number, ease?: Ease];
export type Ease = 'linear' | 'smooth' | 'pop' | 'fall';

const EASES: Record<Ease, (x: number) => number> = {
  linear: (x) => x,
  smooth: (x) => x * x * (3 - 2 * x),
  // Goes a little too far and comes back.
  pop: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
  fall: (x) => x * x,
};
const STEPS = 12;

/**
 * A value over the whole clip as points on the clock. The eased moves are cut into short straight
 * ones, because animations on the native thread know no other.
 */
export function track(start: number, moves: readonly Move[]): { inputRange: number[]; outputRange: number[] } {
  const inputRange = [0];
  const outputRange = [start];
  const add = (at: number, value: number) => {
    if (at <= inputRange.at(-1)!) return;
    inputRange.push(at);
    outputRange.push(value);
  };
  let now = start;
  for (const [from, until, to, ease = 'smooth'] of moves) {
    add(from, now);
    const steps = ease === 'linear' ? 1 : STEPS;
    for (let i = 1; i <= steps; i++) add(from + ((until - from) * i) / steps, now + (to - now) * EASES[ease](i / steps));
    now = to;
  }
  add(CLIP_MS, now);
  return { inputRange, outputRange };
}
