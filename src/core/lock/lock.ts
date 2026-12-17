/**
 * The app lock's rules: when to ask again, and how long to wait after wrong PINs.
 * It keeps someone holding the unlocked phone out of the app. It does not encrypt
 * anything: that is what the sync passphrase and the phone's own storage do.
 */
export const PIN_LENGTH = 6;
/** Away for less than this, such as to pick a file or sign in, and the app stays open. */
export const GRACE_MS = 60_000;

/** Wrong PINs in a row, and when the last one was, in milliseconds. */
export interface Tries {
  fails: number;
  last: number;
}

export const NO_TRIES: Tries = { fails: 0, last: 0 };

const MINUTE = 60_000;
const FREE_TRIES = 4;
/** The waits after the fifth, sixth and seventh wrong PIN; every later one waits the longest. */
const LONGEST_WAIT = 15 * MINUTE;
const WAITS = [MINUTE / 2, MINUTE, 5 * MINUTE];

export function isPin(text: string): boolean {
  return text.length === PIN_LENGTH && /^[0-9]+$/.test(text);
}

export function parseTries(raw: string | null): Tries {
  try {
    const value = JSON.parse(raw ?? '') as Partial<Tries> | null;
    if (Number.isInteger(value?.fails) && Number.isFinite(value?.last)) return { fails: value!.fails!, last: value!.last! };
  } catch {
    // Nothing saved yet, or damaged: counts from zero.
  }
  return NO_TRIES;
}

/**
 * How long until the next try is allowed, in milliseconds.
 * shortcut: moving the phone's clock forward skips the wait, use the time since boot if that ever matters.
 */
export function waitLeft(tries: Tries, now: number): number {
  if (tries.fails <= FREE_TRIES) return 0;
  const wait = WAITS[tries.fails - FREE_TRIES - 1] ?? LONGEST_WAIT;
  // A clock set back must not add hours to the wait.
  return Math.min(wait, Math.max(0, tries.last + wait - now));
}

/** The phone's clock, which anyone holding it can change, and one that only runs forward. Both in milliseconds. */
export interface Moment {
  wall: number;
  steady: number;
}

/** Whether to ask again, for an app that went to the background at `leftAt`. Either clock is enough. */
export function shouldLock(leftAt: Moment | null, now: Moment): boolean {
  if (!leftAt) return false;
  const away = now.wall - leftAt.wall;
  return away >= GRACE_MS || away < 0 || now.steady - leftAt.steady >= GRACE_MS;
}
