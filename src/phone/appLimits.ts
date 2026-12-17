/** Daily limits for single apps, on this device only: the apps on another phone are others. */
import { useSyncExternalStore } from 'react';

import { normaliseAppLimits, type AppLimit } from '@/core/attention/appLimits';
import { getLocal, setLocal } from '@/store/local';

const KEY = 'appLimits';
const listeners = new Set<() => void>();
let current: AppLimit[] | null = null;

function read(): AppLimit[] {
  if (current) return current;
  try {
    current = normaliseAppLimits(JSON.parse(getLocal(KEY) ?? '[]'));
  } catch {
    current = [];
  }
  return current;
}

export function setAppLimits(limits: AppLimit[]): void {
  current = normaliseAppLimits(limits);
  setLocal(KEY, JSON.stringify(current));
  listeners.forEach((run) => run());
}

const NONE: AppLimit[] = [];

export function useAppLimits(): AppLimit[] {
  return useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    read,
    () => NONE,
  );
}
