/** Web version of persistence.ts: the store lives in IndexedDB. */
import type { MergeableStore } from 'tinybase';
import { createIndexedDbPersister } from 'tinybase/persisters/persister-indexed-db';

export const DATABASE_NAME = 'dinpanji';

export async function startPersistence(store: MergeableStore): Promise<() => void> {
  const persister = createIndexedDbPersister(store, DATABASE_NAME);
  await persister.startAutoPersisting();
  return () => {
    void persister.destroy();
  };
}
