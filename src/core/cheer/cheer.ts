/**
 * The full-screen celebration for anything finished. What it shows changes every time: the pet's
 * move, how it comes in, what rains down, the colour and the words each go round their own list,
 * so two in a row never share any of them. See ADR 59.
 */
import type { PetAct } from '../pet/acts';

export type Cheer =
  /** Any one thing done: a habit, a task, a focus session. Closes by itself. */
  | { kind: 'done'; emoji: string; name?: string }
  /** The day's last habit. Waits for a tap. */
  | { kind: 'dayDone'; done: number }
  /** The pet reached a new stage. Waits for a tap. */
  | { kind: 'grew' };

const RANK: Record<Cheer['kind'], number> = { done: 0, dayDone: 1, grew: 2 };

/** Only one shows at a time. A bigger one takes over from a smaller one, and is never replaced by it. */
export function nextCheer(showing: Cheer | null, incoming: Cheer): Cheer {
  return showing && RANK[showing.kind] > RANK[incoming.kind] ? showing : incoming;
}

export const CHEER_ACTS = ['flip', 'cheer', 'twirl', 'dance', 'bounce', 'giggle', 'pump'] as const satisfies readonly PetAct[];
export const CHEER_ENTRANCES = ['rise', 'roll', 'drop', 'grow'] as const;
export const CHEER_SHOWERS = ['confetti', 'leaves', 'stars', 'bubbles', 'hearts'] as const;
export const CHEER_TINTS = ['indigo', 'orange', 'green', 'pink', 'blue', 'purple'] as const;
/** How many lines `cheer.praise` has in the strings. */
export const PRAISES = 9;

export type CheerEntrance = (typeof CHEER_ENTRANCES)[number];
export type CheerShower = (typeof CHEER_SHOWERS)[number];

/** Looks before the first one comes round again. */
export const CHEER_LOOKS = 1260;

/** @param n which celebration this is, counting from any number */
export function cheerLook(n: number) {
  const pick = <T>(list: readonly T[]): T => list[n % list.length]!;
  return {
    act: pick(CHEER_ACTS),
    entrance: pick(CHEER_ENTRANCES),
    shower: pick(CHEER_SHOWERS),
    tint: pick(CHEER_TINTS),
    praise: n % PRAISES,
  };
}
