import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SyncEngine, SyncResult } from './engine';
import { CHANGE_DELAY_MS, MAX_BACKOFF_MS, POLL_MS, startSyncLoop, type SyncStatus } from './loop';

const ok: SyncResult = {
  merged: 0,
  wrote: false,
  skipped: [],
  locked: 0,
  ownLocked: false,
  plain: 0,
  devices: 1,
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(syncOnce: () => Promise<SyncResult>) {
  const statuses: SyncStatus[] = [];
  let changed: (() => void) | undefined;
  const unsubscribe = vi.fn();
  const engine: SyncEngine = {
    syncOnce: vi.fn(syncOnce),
    sealedFiles: () => Promise.resolve([]),
    startOver: () => undefined,
  };
  const loop = startSyncLoop({
    engine,
    onStatus: (status) => statuses.push(status),
    onLocalChange: (listener) => {
      changed = listener;
      return unsubscribe;
    },
    now: () => 42,
  });
  return { loop, engine, statuses, change: () => changed?.(), unsubscribe };
}

describe('sync loop', () => {
  it('syncs at once, then every poll interval', async () => {
    const { engine, statuses, loop } = setup(() => Promise.resolve(ok));
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.syncOnce).toHaveBeenCalledTimes(1);
    expect(statuses.at(-1)).toEqual({
      state: 'idle',
      lastSync: 42,
      result: ok,
    });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(engine.syncOnce).toHaveBeenCalledTimes(2);
    loop.stop();
  });

  it('syncs soon after a local change', async () => {
    const { engine, change, loop } = setup(() => Promise.resolve(ok));
    await vi.advanceTimersByTimeAsync(0);
    change();
    await vi.advanceTimersByTimeAsync(CHANGE_DELAY_MS);
    expect(engine.syncOnce).toHaveBeenCalledTimes(2);
    loop.stop();
  });

  it('backs off after failures and recovers', async () => {
    let fail = true;
    const { engine, statuses, change, loop } = setup(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(ok)));
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toMatchObject({ state: 'error', failures: 1 });
    // A local change does not hammer a failing connection.
    change();
    await vi.advanceTimersByTimeAsync(CHANGE_DELAY_MS);
    expect(engine.syncOnce).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(statuses.at(-1)).toMatchObject({ state: 'error', failures: 2 });
    fail = false;
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(statuses.at(-1)).toMatchObject({ state: 'idle' });
    loop.stop();
  });

  it('never waits longer than the longest back-off', async () => {
    const { engine, loop } = setup(() => Promise.reject(new Error('offline')));
    for (let i = 0; i < 12; i += 1) await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
    expect(vi.mocked(engine.syncOnce).mock.calls.length).toBeGreaterThanOrEqual(10);
    loop.stop();
  });

  it('syncs on request and stops cleanly', async () => {
    const { engine, loop, unsubscribe } = setup(() => Promise.resolve(ok));
    await vi.advanceTimersByTimeAsync(0);
    loop.syncNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.syncOnce).toHaveBeenCalledTimes(2);
    loop.stop();
    expect(unsubscribe).toHaveBeenCalled();
    loop.syncNow();
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(engine.syncOnce).toHaveBeenCalledTimes(2);
  });

  it('ignores a round that finishes after stopping', async () => {
    let resolve: ((r: SyncResult) => void) | undefined;
    const { statuses, loop } = setup(() => new Promise((r) => (resolve = r)));
    await vi.advanceTimersByTimeAsync(0);
    loop.stop();
    resolve?.(ok);
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toMatchObject({ state: 'syncing' });
  });

  it('ignores a failure that arrives after stopping', async () => {
    let reject: ((e: Error) => void) | undefined;
    const { statuses, loop } = setup(() => new Promise((_r, j) => (reject = j)));
    await vi.advanceTimersByTimeAsync(0);
    loop.stop();
    reject?.(new Error('late'));
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toMatchObject({ state: 'syncing' });
  });
});
