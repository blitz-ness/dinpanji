/**
 * The store the app is showing, when the app is open. A background read
 * writes into it, so the app's own saving keeps working and nothing is
 * written to disk twice.
 */
import type { MergeableStore } from 'tinybase';

let live: MergeableStore | null = null;

export function setLiveStore(store: MergeableStore | null): void {
  live = store;
}

export function liveStore(): MergeableStore | null {
  return live;
}
