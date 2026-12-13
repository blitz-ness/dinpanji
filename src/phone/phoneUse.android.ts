import { requireOptionalNativeModule } from 'expo';

import { addDays, type DayKey } from '@/core/dates';
import type { TimeSpan } from '@/core/health/health';
import { LATE_FROM_HOUR, phoneUseByDay, type PhoneUse } from '@/core/signals/signals';

interface Native {
  granted(): boolean;
  openSettings(): boolean;
  read(from: number, to: number): Promise<{ screen: number[]; unlocks: number[] }>;
}

const native = requireOptionalNativeModule<Native>('DinpanjiPhoneUse');

export const phoneUseSupported = native !== null;

export function phoneUseGranted(): boolean {
  try {
    return native?.granted() ?? false;
  } catch {
    return false;
  }
}

export function openPhoneUseSettings(): boolean {
  try {
    return native?.openSettings() ?? false;
  } catch {
    return false;
  }
}

/** Per-day screen time, unlocks and late-night use for the given days (oldest first). */
export async function readPhoneUse(days: DayKey[]): Promise<Map<DayKey, PhoneUse>> {
  if (!native || days.length === 0 || !phoneUseGranted()) return new Map();
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const local = (d: DayKey, hour: number) => {
    const [y, m, n] = d.split('-').map(Number);
    return new Date(y ?? 1970, (m ?? 1) - 1, n ?? 1, hour).getTime();
  };
  try {
    const raw = await native.read(local(addDays(first, -1), LATE_FROM_HOUR), Math.min(Date.now(), local(addDays(last, 1), 0)));
    const spans: TimeSpan[] = [];
    for (let i = 0; i + 1 < raw.screen.length; i += 2) spans.push({ start: raw.screen[i]!, end: raw.screen[i + 1]! });
    return phoneUseByDay(spans, raw.unlocks, days);
  } catch {
    return new Map();
  }
}
