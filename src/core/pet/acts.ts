/**
 * What the pet does and how its face looks while it does it. The moves themselves are drawn in
 * `src/ui/pet`; which one suits a mood is decided here, so it can be tested. No act is sad or
 * disappointed: the pet never makes anyone feel guilty.
 */
import type { PetCondition } from './condition';
import type { PetMood } from './mood';

export const PET_ACTS = [
  'wave',
  'cheer',
  'dance',
  'stretch',
  'yawn',
  'wiggle',
  'giggle',
  'look',
  'flip',
  'twirl',
  'bounce',
  'pump',
  'hop',
  'jog',
  'clap',
  'think',
  'read',
  'nod',
  'inhale',
  'hug',
  'stir',
] as const;
export type PetAct = (typeof PET_ACTS)[number];

/** The pet's mood, or keeping you company through a focus session. */
export type PetPose = PetMood | 'focusing';

export type PetFace = 'calm' | 'glad' | 'joy' | 'asleep' | 'yawn';

/** The little things it does on its own while nothing happens. Asleep it only stirs, and while you focus it only nods along. */
const IDLE: Record<PetPose, readonly PetAct[]> = {
  waiting: ['look', 'wave', 'wiggle', 'stretch', 'hop'],
  happy: ['wiggle', 'look', 'dance', 'hop', 'clap'],
  welcomeBack: ['dance', 'wave', 'cheer', 'clap'],
  resting: ['yawn', 'stretch', 'inhale'],
  sleeping: ['stir'],
  napping: ['stir'],
  focusing: ['nod'],
};

/** What your day adds to that. Tired or low, these and the quiet ones are all it does. */
const FEELS: Record<PetCondition, readonly PetAct[]> = {
  lively: ['jog', 'bounce', 'twirl', 'dance'],
  steady: [],
  tired: ['yawn', 'stretch', 'nod', 'look'],
  tender: ['hug', 'inhale', 'nod', 'wave'],
};

const QUIET: ReadonlySet<PetAct> = new Set<PetAct>(['think', 'read', 'nod', 'inhale', 'look', 'stretch', 'yawn', 'wave', 'hug']);

export function isAsleep(pose: PetPose): boolean {
  return pose === 'sleeping' || pose === 'napping';
}

function isGentle(condition: PetCondition): boolean {
  return condition === 'tired' || condition === 'tender';
}

/** Whether it has its hands free for acts: not asleep, not keeping you company through a focus session. */
function isFree(pose: PetPose): boolean {
  return !isAsleep(pose) && pose !== 'focusing';
}

/**
 * The next little act.
 * @param does what belongs to the page it is on, such as jogging on the body page
 * @param last what it did before, so it never does the same thing twice in a row when it has a choice
 * @param roll a random number from 0 up to 1
 */
export function idleAct(pose: PetPose, condition: PetCondition, does: readonly PetAct[], last: PetAct | null, roll: number): PetAct {
  const all = !isFree(pose)
    ? IDLE[pose]
    : isGentle(condition)
      ? [...does.filter((a) => QUIET.has(a)), ...FEELS[condition]]
      : // The page's own acts come round about twice as often as the rest.
        [...does, ...does, ...IDLE[pose], ...FEELS[condition]];
  const fresh = all.filter((a) => a !== last);
  const acts = fresh.length > 0 ? fresh : all;
  return acts[Math.min(acts.length - 1, Math.floor(roll * acts.length))]!;
}

/** What it does when you arrive at a page, or null when it is asleep or busy with you. */
export function greeting(pose: PetPose, condition: PetCondition, does: readonly PetAct[]): PetAct | null {
  if (!isFree(pose)) return null;
  if (condition === 'tired') return 'yawn';
  if (condition === 'tender') return 'hug';
  return does[0] ?? (condition === 'lively' ? 'bounce' : 'wave');
}

/** Its pace: how long a breath takes and how long it waits between acts, against the usual 1. */
export function pace(pose: PetPose, condition: PetCondition): number {
  if (isAsleep(pose)) return 1.6;
  return condition === 'lively' ? 0.75 : condition === 'tired' ? 1.5 : condition === 'tender' ? 1.25 : 1;
}

/** A check-in gets a cheer; the one that finishes the day gets a dance. */
export function checkInAct(allDone: boolean): PetAct {
  return allDone ? 'dance' : 'cheer';
}

export function faceFor(pose: PetPose, act: PetAct | null, condition: PetCondition = 'steady'): PetFace {
  switch (act) {
    case 'cheer':
    case 'dance':
    case 'giggle':
    case 'flip':
    case 'twirl':
    case 'bounce':
    case 'pump':
    case 'clap':
      return 'joy';
    case 'wave':
    case 'wiggle':
    case 'hop':
    case 'jog':
    case 'hug':
      return 'glad';
    case 'stretch':
    case 'yawn':
      return 'yawn';
    default:
      if (isAsleep(pose)) return 'asleep';
      // A wide grin is no company on a low day.
      if (condition === 'tender') return 'calm';
      return pose === 'happy' || pose === 'welcomeBack' || (condition === 'lively' && pose === 'waiting') ? 'glad' : 'calm';
  }
}
