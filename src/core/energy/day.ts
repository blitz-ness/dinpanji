/**
 * The waking day from the profile, in its own small module so cards that only
 * need wake and bed times don't pull in the energy schedule.
 */

/** The default day when there's no profile yet: up at 06:30, asleep by 23:00. */
export const DEFAULT_DAY = { wake: 6 * 60 + 30, sleep: 23 * 60 };

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutesOf(time: unknown): number | null {
  const m = typeof time === 'string' ? CLOCK.exec(time) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Wake and bed times, in minutes since midnight, straight from the saved
 * profile's JSON. Reading only these two keeps the whole profile code out of
 * the card's bundle. Null when there's no profile.
 */
export function dayFromProfile(raw: unknown): { wake: number; sleep: number } | null {
  if (typeof raw !== 'string' || !raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const p = v as { wake?: unknown; sleep?: unknown };
  return { wake: minutesOf(p.wake) ?? DEFAULT_DAY.wake, sleep: minutesOf(p.sleep) ?? DEFAULT_DAY.sleep };
}
