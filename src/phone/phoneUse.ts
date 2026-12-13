/**
 * Screen time and unlocks from the phone. Only Android offers them to apps
 * (see phoneUse.android.ts); elsewhere there is nothing to read.
 */
import type { DayKey } from '@/core/dates';
import type { PhoneUse } from '@/core/signals/signals';

export const phoneUseSupported = false;

export function phoneUseGranted(): boolean {
  return false;
}

export function openPhoneUseSettings(): boolean {
  return false;
}

export async function readPhoneUse(_days: DayKey[]): Promise<Map<DayKey, PhoneUse>> {
  return new Map();
}
