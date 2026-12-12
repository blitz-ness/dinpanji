import type { Content, MergeableStore } from 'tinybase';

/**
 * Daily snapshots. Sync copies a mistaken delete to every device within
 * seconds, so each device also keeps a copy of the data as it was at the
 * start of each of the last 14 days, and can put one back.
 */
export const SNAPSHOT_FORMAT = 'dinpanji-snapshot';
export const KEEP_DAYS = 14;
/** The slot for the data as it was just before the last restore, so a restore can be undone. */
export const UNDO_SLOT = 'before-restore';

export interface Snapshot {
  format: typeof SNAPSHOT_FORMAT;
  version: 1;
  /** The local day it belongs to, YYYY-MM-DD, or UNDO_SLOT. */
  slot: string;
  takenAt: number;
  device: string;
  content: Content;
}

/** Where snapshots are kept on this device. Every call is synchronous and must not throw. */
export interface SnapshotShelf {
  slots(): string[];
  read(slot: string): string | null;
  /** Returns false when the copy could not be saved, for example when storage is full. */
  write(slot: string, text: string): boolean;
  remove(slot: string): void;
}

export interface SnapshotSummary {
  slot: string;
  takenAt: number;
  /** Row count per table, for showing what a copy holds. */
  rows: Record<string, number>;
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseSnapshot(text: string): Snapshot {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot is not JSON');
  }
  if (!isObject(value) || value.format !== SNAPSHOT_FORMAT) throw new SnapshotError('not a snapshot');
  if (value.version !== 1) throw new SnapshotError('snapshot from a newer version of the app');
  const content = value.content;
  if (!Array.isArray(content) || content.length !== 2 || !isObject(content[0]) || !isObject(content[1])) {
    throw new SnapshotError('damaged snapshot');
  }
  for (const table of Object.values(content[0])) {
    if (!isObject(table) || !Object.values(table).every(isObject)) throw new SnapshotError('damaged snapshot');
  }
  if (typeof value.slot !== 'string' || typeof value.takenAt !== 'number' || typeof value.device !== 'string') {
    throw new SnapshotError('damaged snapshot');
  }
  return value as unknown as Snapshot;
}

function hasData(content: Content): boolean {
  return Object.values(content[0]).some((table) => Object.keys(table).length > 0);
}

function encode(store: MergeableStore, slot: string, device: string, now: number): string {
  const snapshot: Snapshot = { format: SNAPSHOT_FORMAT, version: 1, slot, takenAt: now, device, content: store.getContent() };
  return JSON.stringify(snapshot);
}

/** Day slots on the shelf, newest first. */
export function daySlots(shelf: SnapshotShelf): string[] {
  return shelf
    .slots()
    .filter((slot) => DAY.test(slot))
    .sort()
    .reverse();
}

/**
 * Saves today's copy if this device has none yet, then drops copies beyond
 * the newest 14 days. An empty store is not saved, so a fresh install never
 * pushes a real copy out. Returns true when a copy was saved.
 */
export function takeDailySnapshot(options: {
  store: MergeableStore;
  shelf: SnapshotShelf;
  day: string;
  device: string;
  now?: number;
}): boolean {
  const { store, shelf, day, device, now = Date.now() } = options;
  if (!DAY.test(day)) throw new SnapshotError('day must be YYYY-MM-DD');
  let taken = false;
  if (!daySlots(shelf).includes(day) && hasData(store.getContent())) {
    taken = shelf.write(day, encode(store, day, device, now));
  }
  for (const old of daySlots(shelf).slice(KEEP_DAYS)) shelf.remove(old);
  return taken;
}

/** What each copy on the shelf holds, newest day first, then the undo copy. Damaged copies are left out. */
export function listSnapshots(shelf: SnapshotShelf): { days: SnapshotSummary[]; undo: SnapshotSummary | null } {
  const summary = (slot: string): SnapshotSummary | null => {
    const text = shelf.read(slot);
    if (text === null) return null;
    try {
      const snapshot = parseSnapshot(text);
      const rows: Record<string, number> = {};
      for (const [table, rowsOfTable] of Object.entries(snapshot.content[0])) rows[table] = Object.keys(rowsOfTable).length;
      return { slot, takenAt: snapshot.takenAt, rows };
    } catch {
      return null;
    }
  };
  const days = daySlots(shelf)
    .map(summary)
    .filter((item): item is SnapshotSummary => item !== null);
  return { days, undo: shelf.slots().includes(UNDO_SLOT) ? summary(UNDO_SLOT) : null };
}

/**
 * Puts a copy back. The current data is first saved to the undo slot. The
 * copy is written as new changes, so it wins over what is there now and sync
 * carries the restore to every other device, deletions included.
 */
export function restoreSnapshot(options: {
  store: MergeableStore;
  shelf: SnapshotShelf;
  slot: string;
  device: string;
  now?: number;
}): void {
  const { store, shelf, slot, device, now = Date.now() } = options;
  const text = shelf.read(slot);
  if (text === null) throw new SnapshotError('no such snapshot');
  const snapshot = parseSnapshot(text);
  if (slot !== UNDO_SLOT && !shelf.write(UNDO_SLOT, encode(store, UNDO_SLOT, device, now))) {
    throw new SnapshotError('could not save the current data before restoring');
  }
  store.setContent(snapshot.content);
  if (slot === UNDO_SLOT) shelf.remove(UNDO_SLOT);
}

/** A shelf in memory, for tests. */
export function createMemoryShelf(limit = Infinity): SnapshotShelf & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    slots: () => [...data.keys()],
    read: (slot) => data.get(slot) ?? null,
    write: (slot, text) => {
      if (data.size >= limit && !data.has(slot)) return false;
      data.set(slot, text);
      return true;
    },
    remove: (slot) => {
      data.delete(slot);
    },
  };
}
