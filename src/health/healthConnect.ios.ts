/**
 * Reads steps and exercise minutes from Apple Health. Only reads: Dinpanji
 * never writes to Apple Health. Every call catches its own errors, so a
 * device without Apple Health, such as most iPads, simply has nothing to read.
 *
 * Apple Health never tells an app whether the person allowed reading: a
 * refusal looks the same as a day with no data. So "granted" here means
 * "was asked", and HealthSync passes healthKeepOnZero so a 0 never clears
 * a row.
 */
import {
  AuthorizationRequestStatus,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryStatisticsForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';
import { Linking } from 'react-native';

import { addDays, type DayKey } from '@/core/dates';
import { coveredMinutes, type HealthReadings, type HealthSource, type TimeSpan } from '@/core/health/health';

export type HealthStatus = 'ready' | 'needsUpdate' | 'unavailable';

export const healthSupported = true;
/** The i18n block that names this phone's health store. */
export const healthText = 'appleHealth';
/** Whether a reading of 0 may mean "no access", so it mustn't clear a row. */
export const healthKeepOnZero = true;

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const EXERCISE = 'HKQuantityTypeIdentifierAppleExerciseTime';
const WORKOUTS = 'HKWorkoutTypeIdentifier';

const TYPES = {
  steps: [STEPS],
  exercise: [EXERCISE, WORKOUTS],
} as const;

function available(): boolean {
  try {
    return isHealthDataAvailable();
  } catch {
    return false;
  }
}

export async function healthStatus(): Promise<HealthStatus> {
  return available() ? 'ready' : 'unavailable';
}

async function asked(source: HealthSource): Promise<boolean> {
  try {
    const status = await getRequestStatusForAuthorization({ toRead: TYPES[source] });
    return status === AuthorizationRequestStatus.unnecessary;
  } catch {
    return false;
  }
}

/** Shows Apple Health's sheet for the sources and returns the ones it was shown for. */
export async function requestHealth(sources: HealthSource[]): Promise<HealthSource[]> {
  if (sources.length === 0 || !available()) return [];
  try {
    await requestAuthorization({ toRead: sources.flatMap((s) => TYPES[s]) });
  } catch {
    return [];
  }
  return grantedHealth(sources);
}

export async function grantedHealth(sources: readonly HealthSource[] = ['steps', 'exercise']): Promise<HealthSource[]> {
  if (!available()) return [];
  const out: HealthSource[] = [];
  for (const source of sources) if (await asked(source)) out.push(source);
  return out;
}

/** Local midnight at the start of a day. */
function midnight(day: DayKey): Date {
  const [y, m, n] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1);
}

async function daySum(identifier: typeof STEPS | typeof EXERCISE, unit: 'count' | 'min', day: DayKey): Promise<number> {
  const r = await queryStatisticsForQuantity(identifier, ['cumulativeSum'], {
    filter: { date: { startDate: midnight(day), endDate: midnight(addDays(day, 1)) } },
    unit,
  });
  return r.sumQuantity?.quantity ?? 0;
}

/**
 * Totals per day. Steps come from Apple Health's own sum, which removes
 * double counting between the phone and a watch. Exercise minutes are the
 * larger of the exercise ring's minutes and the time covered by workouts, so
 * someone without an Apple Watch still gets minutes from a workout app.
 */
export async function readHealth(sources: HealthSource[], days: DayKey[]): Promise<HealthReadings> {
  const out: HealthReadings = {};
  const first = days[0];
  const last = days[days.length - 1];
  if (sources.length === 0 || !first || !last || !available()) return out;
  for (const source of sources) {
    const totals = new Map<DayKey, number>();
    try {
      if (source === 'steps') {
        for (const day of days) totals.set(day, await daySum(STEPS, 'count', day));
      } else {
        let spans: TimeSpan[] = [];
        try {
          const workouts = await queryWorkoutSamples({
            filter: { date: { startDate: midnight(first), endDate: midnight(addDays(last, 1)) } },
            limit: 0,
          });
          spans = workouts.map((w) => ({ start: w.startDate.getTime(), end: w.endDate.getTime() }));
        } catch {
          // No workouts to add; the exercise ring still counts.
        }
        for (const day of days) {
          const ring = await daySum(EXERCISE, 'min', day);
          const worked = coveredMinutes(spans, midnight(day).getTime(), midnight(addDays(day, 1)).getTime());
          totals.set(day, Math.max(ring, worked));
        }
      }
      out[source] = totals;
    } catch {
      // Leave this source out, so nothing already filled in is taken away.
    }
  }
  return out;
}

/** Opens the Health app, where the person can change what Dinpanji may read. */
export function openHealthSettings(): void {
  Linking.openURL('x-apple-health://').catch(() => {
    Linking.openSettings().catch(() => {});
  });
}
