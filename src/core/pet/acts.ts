/**
 * What the pet does and how its face looks while it does it. The moves themselves are drawn in
 * `src/ui/pet`; which one suits a mood is decided here, so it can be tested. No act is sad or
 * disappointed: the pet never makes anyone feel guilty.
 */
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
] as const;
export type PetAct = (typeof PET_ACTS)[number];

/** The pet's mood, or keeping you company through a focus session. */
export type PetPose = PetMood | 'focusing';

export type PetFace = 'calm' | 'glad' | 'joy' | 'asleep' | 'yawn';

/** The little things it does on its own while nothing happens. Asleep or focusing, it stays put. */
const IDLE: Record<PetPose, readonly PetAct[]> = {
  waiting: ['look', 'wave', 'wiggle', 'stretch'],
  happy: ['wiggle', 'look', 'dance', 'stretch'],
  welcomeBack: ['dance', 'wave', 'cheer'],
  resting: ['yawn', 'stretch'],
  sleeping: [],
  napping: [],
  focusing: [],
};

export function isAsleep(pose: PetPose): boolean {
  return pose === 'sleeping' || pose === 'napping';
}

/** @param roll a random number from 0 up to 1 */
export function idleAct(pose: PetPose, roll: number): PetAct | null {
  const acts = IDLE[pose];
  return acts[Math.min(acts.length - 1, Math.floor(roll * acts.length))] ?? null;
}

/** A check-in gets a cheer; the one that finishes the day gets a dance. */
export function checkInAct(allDone: boolean): PetAct {
  return allDone ? 'dance' : 'cheer';
}

export function faceFor(pose: PetPose, act: PetAct | null): PetFace {
  switch (act) {
    case 'cheer':
    case 'dance':
    case 'giggle':
    case 'flip':
    case 'twirl':
    case 'bounce':
    case 'pump':
      return 'joy';
    case 'wave':
    case 'wiggle':
      return 'glad';
    case 'stretch':
    case 'yawn':
      return 'yawn';
    case 'look':
    case null:
      if (isAsleep(pose)) return 'asleep';
      return pose === 'happy' || pose === 'welcomeBack' ? 'glad' : 'calm';
  }
}
