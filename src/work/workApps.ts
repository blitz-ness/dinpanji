/**
 * Which apps were in front, for the work-life balance part. Only Android
 * offers this to apps (see workApps.android.ts); elsewhere there is nothing
 * to read, and work minutes come from the calendar and the computer instead.
 */
import type { AppNotice } from '@/core/attention/appLimits';
import type { AppSpan } from '@/core/balance/work';

export interface RecentApp {
  id: string;
  label: string;
  minutes: number;
}

export const workAppsSupported = false;

export async function readAppSpans(_from: number, _to: number, _packages: string[]): Promise<AppSpan[]> {
  return [];
}

export async function recentApps(_days: number): Promise<RecentApp[]> {
  return [];
}

export async function watchApps(_notices: AppNotice[], _channelName: string): Promise<void> {}
