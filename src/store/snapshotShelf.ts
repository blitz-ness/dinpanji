import type { SnapshotShelf } from '@/sync';

import { getLocal, removeLocal, setLocal } from './local';

const INDEX_KEY = 'snapshotSlots';
const PREFIX = 'snapshot:';

function readIndex(): string[] {
  try {
    const parsed: unknown = JSON.parse(getLocal(INDEX_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((slot): slot is string => typeof slot === 'string') : [];
  } catch {
    return [];
  }
}

/** Daily snapshots kept in this device's own storage (SQLite on phones, localStorage on the web). They never sync. */
export const localShelf: SnapshotShelf = {
  slots: readIndex,
  read: (slot) => getLocal(PREFIX + slot),
  write(slot, text) {
    if (!setLocal(PREFIX + slot, text)) return false;
    const index = readIndex();
    if (!index.includes(slot)) setLocal(INDEX_KEY, JSON.stringify([...index, slot]));
    return true;
  },
  remove(slot) {
    removeLocal(PREFIX + slot);
    setLocal(INDEX_KEY, JSON.stringify(readIndex().filter((s) => s !== slot)));
  },
};
