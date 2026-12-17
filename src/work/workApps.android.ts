import { requireOptionalNativeModule } from 'expo';

import type { AppNotice } from '@/core/attention/appLimits';
import type { AppSpan } from '@/core/balance/work';
import { phoneUseGranted } from '@/phone/phoneUse';

export interface RecentApp {
  id: string;
  label: string;
  minutes: number;
}

interface Native {
  readApps(from: number, to: number, packages: string[]): Promise<{ apps: string[]; starts: number[]; ends: number[] }>;
  recentApps(from: number, to: number): Promise<RecentApp[]>;
  watchApps(rules: string, channelName: string): Promise<void>;
}

const native = requireOptionalNativeModule<Native>('DinpanjiPhoneUse');

/** True when this phone can say which apps were in front (Android, with usage access turned on). */
export const workAppsSupported = native !== null && typeof native.readApps === 'function';

/** When each of the given apps was in front between `from` and `to`. */
export async function readAppSpans(from: number, to: number, packages: string[]): Promise<AppSpan[]> {
  if (!workAppsSupported || packages.length === 0 || !phoneUseGranted()) return [];
  try {
    const raw = await native!.readApps(from, to, packages);
    const out: AppSpan[] = [];
    for (let i = 0; i < raw.apps.length; i++) {
      const start = raw.starts[i];
      const end = raw.ends[i];
      if (typeof start === 'number' && typeof end === 'number' && end > start) out.push({ app: raw.apps[i]!, start, end });
    }
    return out;
  } catch {
    return [];
  }
}

/** Apps used in the last `days` days, most used first, so the person can mark which are for work. */
export async function recentApps(days: number): Promise<RecentApp[]> {
  if (!workAppsSupported || !phoneUseGranted()) return [];
  try {
    const now = Date.now();
    return await native!.recentApps(now - days * 86_400_000, now);
  } catch {
    return [];
  }
}

/** Hands the daily limits to the phone, which checks them while Sirel is closed. An empty list ends that. */
export async function watchApps(notices: AppNotice[], channelName: string): Promise<void> {
  // A build from before app limits has no such function.
  if (typeof native?.watchApps !== 'function') return;
  await native.watchApps(JSON.stringify(notices), channelName).catch(() => undefined);
}
