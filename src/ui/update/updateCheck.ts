/**
 * Keeps the daily release check's small state on this device: whether it is
 * on, the last day it ran, what it found and which update was put off.
 */
import * as Application from 'expo-application';
import Constants from 'expo-constants';

import { REPO_URL } from '@/core/feedback';
import { newestRelease, RELEASES_API, type AvailableUpdate } from '@/core/update/update';
import { getLocal, removeLocal, setLocal } from '@/store/local';

const KEYS = { off: 'updateCheckOff', lastDay: 'updateCheckDay', found: 'updateFound', dismissed: 'updateDismissed' } as const;

export function installed() {
  const build = Number(Application.nativeBuildVersion);
  return { version: Constants.expoConfig?.version ?? '', build: Number.isInteger(build) && build > 0 ? build : null };
}

export function isCheckOn(): boolean {
  return getLocal(KEYS.off) !== 'yes';
}

export function setCheckOn(on: boolean): void {
  if (on) removeLocal(KEYS.off);
  else {
    setLocal(KEYS.off, 'yes');
    removeLocal(KEYS.found);
  }
}

export function lastCheckDay(): string | null {
  return getLocal(KEYS.lastDay);
}

/** The update found by the last check, read back with the same care as a fresh answer. */
export function foundUpdate(): AvailableUpdate | null {
  try {
    const parsed: unknown = JSON.parse(getLocal(KEYS.found) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { version, build, url } = parsed as Record<string, unknown>;
    if (typeof version !== 'string' || typeof url !== 'string' || !url.startsWith(`${REPO_URL}/releases/`)) return null;
    return { version, build: typeof build === 'number' ? build : null, url };
  } catch {
    return null;
  }
}

export function dismissedKey(): string | null {
  return getLocal(KEYS.dismissed);
}

export function dismiss(key: string): void {
  setLocal(KEYS.dismissed, key);
}

/** Asks GitHub for the newest release, whenever it is called; the once-a-day limit is the banner's. Returns undefined when the check couldn't run, so it is tried again later. */
export async function checkNow(today: string): Promise<AvailableUpdate | null | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
    if (!response.ok) return undefined;
    const update = newestRelease(await response.json());
    setLocal(KEYS.lastDay, today);
    if (update) setLocal(KEYS.found, JSON.stringify(update));
    else removeLocal(KEYS.found);
    return update;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
