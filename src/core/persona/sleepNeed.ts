/**
 * How much sleep the person needs, kept apart from the rest of the profile so
 * the sleep debt line can read it without loading the whole profile code.
 */
export const SLEEP_NEED_MIN = 7 * 60;
export const SLEEP_NEED_MAX = 10 * 60;
/** What the app works out itself is a guess, so it is said in half hours. What you set is kept to the minute. */
export const SLEEP_NEED_STEP = 30;
export const DEFAULT_SLEEP_NEED = 8 * 60;

export function cleanSleepNeed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_SLEEP_NEED;
  return Math.min(SLEEP_NEED_MAX, Math.max(SLEEP_NEED_MIN, Math.round(value)));
}

/** The need to count sleep debt against, from the saved profile's JSON: what the nights showed, or else what the person said. */
export function sleepNeedFromText(text: unknown): number {
  if (typeof text !== 'string' || text === '') return DEFAULT_SLEEP_NEED;
  try {
    const v = JSON.parse(text) as { sleepNeed?: unknown; needLearned?: unknown } | null;
    if (!v || typeof v !== 'object') return DEFAULT_SLEEP_NEED;
    return typeof v.needLearned === 'number' && v.needLearned > 0 ? cleanSleepNeed(v.needLearned) : cleanSleepNeed(v.sleepNeed);
  } catch {
    return DEFAULT_SLEEP_NEED;
  }
}
