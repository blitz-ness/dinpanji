import type { SyncEngine, SyncResult } from './engine';

export const POLL_MS = 15_000;
export const CHANGE_DELAY_MS = 2_000;
/** Waits double after each failure in a row, up to five minutes. */
export const MAX_BACKOFF_MS = 5 * 60_000;

export type SyncStatus =
  | { state: 'idle'; lastSync?: number; result?: SyncResult }
  | { state: 'syncing'; lastSync?: number }
  | { state: 'error'; lastSync?: number; error: unknown; failures: number };

interface Timers {
  setTimeout(handler: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

interface Options {
  engine: SyncEngine;
  onStatus: (status: SyncStatus) => void;
  /** Subscribes to local changes; returns an unsubscribe function. */
  onLocalChange?: (listener: () => void) => () => void;
  now?: () => number;
  timers?: Timers;
}

export interface SyncLoop {
  /** Syncs straight away, for a "Sync now" button or when the app comes back to the front. */
  syncNow(): void;
  stop(): void;
}

/**
 * Keeps one device in sync while the app is open: a round every 15 seconds,
 * one shortly after each local change, and slower retries while offline.
 */
export function startSyncLoop({
  engine,
  onStatus,
  onLocalChange,
  now = Date.now,
  timers = globalThis as unknown as Timers,
}: Options): SyncLoop {
  let stopped = false;
  let timer: unknown;
  let lastSync: number | undefined;
  let failures = 0;

  function schedule(ms: number) {
    if (stopped) return;
    if (timer !== undefined) timers.clearTimeout(timer);
    timer = timers.setTimeout(() => {
      timer = undefined;
      void run();
    }, ms);
  }

  async function run() {
    if (stopped) return;
    onStatus({ state: 'syncing', lastSync });
    try {
      const result = await engine.syncOnce();
      if (stopped) return;
      failures = 0;
      lastSync = now();
      onStatus({ state: 'idle', lastSync, result });
      schedule(POLL_MS);
    } catch (error) {
      if (stopped) return;
      failures += 1;
      onStatus({ state: 'error', lastSync, error, failures });
      schedule(Math.min(POLL_MS * 2 ** (failures - 1), MAX_BACKOFF_MS));
    }
  }

  const unsubscribe = onLocalChange?.(() => {
    if (failures === 0) schedule(CHANGE_DELAY_MS);
  });
  schedule(0);

  return {
    syncNow: () => schedule(0),
    stop() {
      stopped = true;
      if (timer !== undefined) timers.clearTimeout(timer);
      unsubscribe?.();
    },
  };
}
