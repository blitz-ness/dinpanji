import { useEffect } from 'react';

import { takeDailySnapshot } from '@/sync';

import { useAppStore, useDeviceId, useToday } from './hooks';
import { localShelf } from './snapshotShelf';

/** Saves a copy of the data the first time the app runs each day, before the day's changes. */
export function SnapshotKeeper() {
  const store = useAppStore();
  const device = useDeviceId();
  const today = useToday();
  useEffect(() => {
    try {
      takeDailySnapshot({ store, shelf: localShelf, day: today, device });
    } catch {
      // A missed copy is retried at the next start and must never stop the app.
    }
  }, [store, device, today]);
  return null;
}
