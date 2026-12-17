/**
 * Sitting still, four ways: doing nothing at all (Stolen Focus and The Comfort Crisis: a mind needs to wander and be
 * bored), a guided meditation (The Power of Now, Wherever You Go), and letting stress out of the body once the stressful
 * thing is over (Burnout: the cycle ends in the body, not in the head), and
 * picturing the day ahead before it starts (The Miracle Morning). Words come one at a time, with long gaps.
 */
export const SITS = {
  nothing: { minutes: [2, 5, 10], lines: [] },
  meditate: {
    minutes: [3, 5, 10],
    lines: [
      ['settle', 10],
      ['breath', 25],
      ['body', 20],
      ['sounds', 15],
      ['thoughts', 20],
      ['back', 10],
    ],
  },
  unwind: {
    minutes: [3, 5],
    lines: [
      ['shake', 20],
      ['squeeze', 20],
      ['sigh', 30],
      ['hug', 15],
      ['around', 15],
    ],
  },
  picture: {
    minutes: [2, 3, 5],
    lines: [
      ['still', 15],
      ['evening', 25],
      ['hard', 25],
      ['first', 20],
      ['go', 15],
    ],
  },
} as const satisfies Record<string, { minutes: readonly number[]; lines: readonly (readonly [string, number])[] }>;

export type Sit = keyof typeof SITS;
export const SIT_KEYS = Object.keys(SITS) as Sit[];

export function isSit(value: unknown): value is Sit {
  return typeof value === 'string' && Object.hasOwn(SITS, value);
}

export interface SitStatus {
  /** The line to show, '' when there is none. */
  line: string;
  /** How much of the whole sit is behind you, 0 to 1. */
  progress: number;
  finished: boolean;
}

/** Where a sit is after `elapsedMs`. Each line takes its share of the time, whatever the length. */
export function sitAt(sit: Sit, minutes: number, elapsedMs: number): SitStatus {
  const lines: readonly (readonly [string, number])[] = SITS[sit].lines;
  const progress = Math.min(1, Math.max(0, elapsedMs) / (minutes * 60_000));
  const whole = lines.reduce((sum, [, share]) => sum + share, 0);
  let end = 0;
  const now = lines.find(([, share]) => {
    end += share;
    return progress < end / whole;
  });
  return { line: (now ?? lines.at(-1))?.[0] ?? '', progress, finished: progress >= 1 };
}
